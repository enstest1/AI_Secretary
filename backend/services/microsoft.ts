import { Client } from '@microsoft/microsoft-graph-client';
import { AuthenticationProvider } from '@microsoft/microsoft-graph-client';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { singleton, inject } from 'tsyringe';
import type { FileUpload } from '../../shared/types.js';
import { retryMicrosoft } from '../utils/retry.js';
import { logBusiness, logError } from '../utils/logger.js';
import { supabase } from '../utils/supabase.js';

class CustomAuthProvider implements AuthenticationProvider {
  constructor(private getAccessTokenFn: () => Promise<string>) {}

  async getAccessToken(): Promise<string> {
    return await this.getAccessTokenFn();
  }
}

@singleton()
export class MicrosoftGraphService {
  private msalClient: ConfidentialClientApplication;

  constructor(
    @inject('microsoftClientId') private clientId: string,
    @inject('microsoftClientSecret') private clientSecret: string,
    @inject('microsoftRedirectUrl') private redirectUrl: string
  ) {
    console.log('MicrosoftGraphService constructor called');
    this.msalClient = new ConfidentialClientApplication({
      auth: {
        clientId: this.clientId,
        clientSecret: this.clientSecret,
        authority: 'https://login.microsoftonline.com/common',
      },
    });
  }

  generateAuthUrl(userId: string): string {
    const scopes = [
      'User.Read',
      'Files.ReadWrite',
      'Files.ReadWrite.All',
      'offline_access',
    ];

    return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?` +
      `client_id=${encodeURIComponent(this.clientId)}&` +
      `response_type=code&` +
      `redirect_uri=${encodeURIComponent(this.redirectUrl)}&` +
      `scope=${encodeURIComponent(scopes.join(' '))}&` +
      `response_mode=query&` +
      `state=${encodeURIComponent(userId)}&` +
      `prompt=consent`;
  }

  async exchangeCodeForTokens(code: string, userId: string): Promise<void> {
    try {
      const tokenRequest = {
        code,
        scopes: [
          'User.Read',
          'Files.ReadWrite',
          'Files.ReadWrite.All',
          'offline_access',
        ],
        redirectUri: this.redirectUrl,
      };

      const response = await retryMicrosoft(async () => {
        return await this.msalClient.acquireTokenByCode(tokenRequest);
      });

      if (!response.account) {
        throw new Error('No account received from Microsoft');
      }

      await this.storeTokens(userId, response);

      logBusiness('microsoft_oauth_completed', userId, {
        expiresOn: response.expiresOn,
      });
    } catch (error) {
      logError('Failed to exchange Microsoft OAuth code', error as Error, {
        userId,
        code: code.substring(0, 10) + '...',
      });
      throw error;
    }
  }

  private async storeTokens(userId: string, tokens: any): Promise<void> {
    const { error } = await supabase
      .from('oauth_tokens')
      .upsert({
        user_id: userId,
        provider: 'microsoft',
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
        expires_at: tokens.expiresOn ? new Date(tokens.expiresOn).toISOString() : undefined,
        scope: tokens.scopes?.join(' '),
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,provider'
      });
    if (error) throw error;
  }

  async getAuthenticatedClient(userId: string): Promise<Client> {
    const authProvider = new CustomAuthProvider(async () => {
      return await this.getAccessToken(userId);
    });

    return Client.initWithMiddleware({
      authProvider,
    });
  }

  private async getAccessToken(userId: string): Promise<string> {
    const { data: tokenRecord, error } = await supabase
      .from('oauth_tokens')
      .select('*')
      .eq('user_id', userId)
      .eq('provider', 'microsoft')
      .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"
    if (!tokenRecord) {
      throw new Error(`No Microsoft tokens found for user ${userId}`);
    }
    // Check if token is expired and refresh if needed
    if (tokenRecord.expires_at && new Date() >= new Date(tokenRecord.expires_at)) {
      return await this.refreshAccessToken(userId);
    }
    return tokenRecord.access_token!;
  }

  private async refreshAccessToken(userId: string): Promise<string> {
    try {
      // Get the refresh token from database
      const { data: tokenRecord, error } = await supabase
        .from('oauth_tokens')
        .select('refresh_token')
        .eq('user_id', userId)
        .eq('provider', 'microsoft')
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"
      if (!tokenRecord?.refresh_token) {
        throw new Error('No refresh token found for user');
      }

      // Use the refresh token directly with MSAL
      const refreshRequest = {
        refreshToken: tokenRecord.refresh_token,
        scopes: [
          'User.Read',
          'Files.ReadWrite',
          'Files.ReadWrite.All',
          'offline_access',
        ],
      };

      const response = await retryMicrosoft(async () => {
        return await this.msalClient.acquireTokenByRefreshToken(refreshRequest);
      });

      if (!response) {
        throw new Error('No response received from Microsoft token refresh');
      }

      await this.storeTokens(userId, response);

      logBusiness('microsoft_token_refreshed', userId);

      return response.accessToken;
    } catch (error) {
      logError('Failed to refresh Microsoft access token', error as Error, {
        userId,
      });
      throw error;
    }
  }

  async uploadFile(userId: string, file: FileUpload): Promise<string> {
    try {
      const client = await this.getAuthenticatedClient(userId);
      const { fileName, fileData, oneDrivePath = '/AISecretary' } = file;

      // For files smaller than 4MB, use simple upload
      if (fileData.length < 4 * 1024 * 1024) {
        const response = await retryMicrosoft(async () => {
          return await client
            .api(`/me/drive/root:${oneDrivePath}/${fileName}:/content`)
            .put(fileData);
        });

        const fileId = response.id;
        const shareLink = await this.createShareLink(userId, fileId);

        logBusiness('microsoft_file_uploaded', userId, {
          fileName,
          fileSize: fileData.length,
          oneDrivePath,
          fileId,
        });

        return shareLink;
      } else {
        // For larger files, use resumable upload
        return await this.uploadLargeFile(userId, file);
      }
    } catch (error) {
      logError('Failed to upload file to OneDrive', error as Error, {
        userId,
        fileName: file.fileName,
        fileSize: file.fileData.length,
      });
      throw error;
    }
  }

  private async uploadLargeFile(userId: string, file: FileUpload): Promise<string> {
    const client = await this.getAuthenticatedClient(userId);
    const { fileName, fileData, oneDrivePath = '/AISecretary' } = file;

    // Create upload session
    const uploadSession = await retryMicrosoft(async () => {
      return await client
        .api(`/me/drive/root:${oneDrivePath}/${fileName}:/createUploadSession`)
        .post({
          item: {
            '@microsoft.graph.conflictBehavior': 'rename',
            name: fileName,
          },
        });
    });

    const uploadUrl = uploadSession.uploadUrl;
    const chunkSize = 320 * 1024; // 320KB chunks
    let offset = 0;

    while (offset < fileData.length) {
      const chunk = fileData.slice(offset, Math.min(offset + chunkSize, fileData.length));
      const contentRange = `bytes ${offset}-${offset + chunk.length - 1}/${fileData.length}`;

      const response = await retryMicrosoft(async () => {
        return await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Range': contentRange,
            'Content-Length': chunk.length.toString(),
          },
          body: chunk,
        });
      });

      if (response.status === 201 || response.status === 200) {
        // Upload complete
        const result = await response.json();
        const shareLink = await this.createShareLink(userId, result.id);

        logBusiness('microsoft_large_file_uploaded', userId, {
          fileName,
          fileSize: fileData.length,
          oneDrivePath,
          fileId: result.id,
        });

        return shareLink;
      } else if (response.status === 202) {
        // Continue uploading
        offset += chunk.length;
      } else {
        throw new Error(`Upload failed with status ${response.status}`);
      }
    }

    throw new Error('Upload session completed without receiving file ID');
  }

  private async createShareLink(userId: string, fileId: string): Promise<string> {
    try {
      const client = await this.getAuthenticatedClient(userId);

      const permission = await retryMicrosoft(async () => {
        return await client
          .api(`/me/drive/items/${fileId}/createLink`)
          .post({
            type: 'view',
            scope: 'anonymous',
          });
      });

      return permission.link.webUrl;
    } catch (error) {
      logError('Failed to create OneDrive share link', error as Error, {
        userId,
        fileId,
      });
      // Return a direct link if share link creation fails
      return `https://onedrive.live.com/view.aspx?resid=${fileId}`;
    }
  }

  async downloadFile(userId: string, fileName: string, oneDrivePath: string = '/AISecretary'): Promise<Buffer | null> {
    try {
      const client = await this.getAuthenticatedClient(userId);

      const stream = await retryMicrosoft(async () => {
        return await client
          .api(`/me/drive/root:${oneDrivePath}/${fileName}:/content`)
          .getStream();
      });

      // Convert stream to buffer
      const chunks: Uint8Array[] = [];
      return new Promise((resolve, reject) => {
        stream.on('data', (chunk: Uint8Array) => chunks.push(chunk));
        stream.on('end', () => resolve(Buffer.concat(chunks)));
        stream.on('error', reject);
      });
    } catch (error) {
      logError('Failed to download file from OneDrive', error as Error, {
        userId,
        fileName,
        oneDrivePath,
      });
      return null;
    }
  }

  async listFiles(userId: string, oneDrivePath: string = '/AISecretary'): Promise<any[]> {
    try {
      const client = await this.getAuthenticatedClient(userId);

      const response = await retryMicrosoft(async () => {
        return await client
          .api(`/me/drive/root:${oneDrivePath}:/children`)
          .get();
      });

      return response.value || [];
    } catch (error) {
      logError('Failed to list OneDrive files', error as Error, {
        userId,
        oneDrivePath,
      });
      return [];
    }
  }

  async deleteFile(userId: string, fileName: string, oneDrivePath: string = '/AISecretary'): Promise<void> {
    try {
      const client = await this.getAuthenticatedClient(userId);

      await retryMicrosoft(async () => {
        return await client
          .api(`/me/drive/root:${oneDrivePath}/${fileName}`)
          .delete();
      });

      logBusiness('microsoft_file_deleted', userId, {
        fileName,
        oneDrivePath,
      });
    } catch (error) {
      logError('Failed to delete OneDrive file', error as Error, {
        userId,
        fileName,
        oneDrivePath,
      });
      throw error;
    }
  }

  async createFolder(userId: string, folderName: string, parentPath: string = '/AISecretary'): Promise<string> {
    try {
      const client = await this.getAuthenticatedClient(userId);

      const response = await retryMicrosoft(async () => {
        return await client
          .api(`/me/drive/root:${parentPath}:/children`)
          .post({
            name: folderName,
            folder: {},
            '@microsoft.graph.conflictBehavior': 'rename',
          });
      });

      logBusiness('microsoft_folder_created', userId, {
        folderName,
        parentPath,
        folderId: response.id,
      });

      return response.id;
    } catch (error) {
      logError('Failed to create OneDrive folder', error as Error, {
        userId,
        folderName,
        parentPath,
      });
      throw error;
    }
  }

  async hasValidTokens(userId: string): Promise<boolean> {
    try {
      const { data: tokenRecord, error } = await supabase
        .from('oauth_tokens')
        .select('refresh_token,expires_at')
        .eq('user_id', userId)
        .eq('provider', 'microsoft')
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return !!tokenRecord?.refresh_token;
    } catch (error) {
      logError('Failed to check Microsoft tokens', error as Error, { userId });
      return false;
    }
  }

  async revokeTokens(userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('oauth_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('provider', 'microsoft');

      if (error) throw error;

      logBusiness('microsoft_tokens_revoked', userId);
    } catch (error) {
      logError('Failed to revoke Microsoft tokens', error as Error, { userId });
      throw error;
    }
  }

  determineMimeType(fileName: string): string {
    const extension = fileName.split('.').pop()?.toLowerCase();
    
    const mimeTypes: Record<string, string> = {
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'ppt': 'application/vnd.ms-powerpoint',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'txt': 'text/plain',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'mp4': 'video/mp4',
      'mp3': 'audio/mp3',
      'zip': 'application/zip',
    };

    return mimeTypes[extension || ''] || 'application/octet-stream';
  }
}