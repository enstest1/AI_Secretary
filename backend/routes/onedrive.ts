import express from 'express';
import { container } from 'tsyringe';
import { MicrosoftGraphService } from '../services/microsoft.js';
import { logBusiness, logError } from '../utils/logger.js';
import { FileUpload } from '../../shared/types.js';

const router = express.Router();

const getMicrosoftService = () => container.resolve(MicrosoftGraphService);

/**
 * Create a folder in OneDrive
 * @route POST /api/onedrive/folders/:userId
 * @body {string} folderName - Name of the folder to create
 * @body {string} [parentPath] - Optional parent path (defaults to /AISecretary)
 */
router.post('/folders/:userId', async (req, res) => {
  try {
    const microsoftService = getMicrosoftService();
    const { userId } = req.params;
    const { folderName, parentPath } = req.body;

    if (!userId || !folderName) {
      return res.status(400).json({ error: 'userId and folderName are required' });
    }

    const folderId = await microsoftService.createFolder(userId, folderName, parentPath);

    logBusiness('onedrive_folder_created', userId, { folderName, parentPath, folderId });
    res.json({ success: true, folderId, folderName, parentPath, message: 'Folder created successfully' });
  } catch (error) {
    logError('Failed to create OneDrive folder', error as Error, { userId: req.params.userId, folderName: req.body.folderName });
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

/**
 * Upload a file to OneDrive
 * @route POST /api/onedrive/upload/:userId
 * @body {string} fileName - Name of the file
 * @body {string} fileData - Base64 encoded file content
 * @body {string} [oneDrivePath] - Optional OneDrive path (defaults to /AISecretary)
 */
router.post('/upload/:userId', async (req, res) => {
  try {
    const microsoftService = getMicrosoftService();
    const { userId } = req.params;
    const { fileName, fileData, oneDrivePath } = req.body;

    if (!userId || !fileName || !fileData) {
      return res.status(400).json({ error: 'userId, fileName, and fileData are required' });
    }

    // Convert base64 to buffer
    const buffer = Buffer.from(fileData, 'base64');
    
    // Determine MIME type from file extension
    const mimeType = microsoftService.determineMimeType(fileName);
    
    const fileUpload: FileUpload = {
      fileName,
      fileData: buffer,
      mimeType,
      oneDrivePath
    };

    const shareLink = await microsoftService.uploadFile(userId, fileUpload);
    
    logBusiness('onedrive_file_uploaded', userId, {
      fileName,
      fileSize: buffer.length,
      oneDrivePath,
      shareLink,
    });
    res.json({ success: true, fileName, oneDrivePath, shareLink, fileSize: buffer.length, message: 'File uploaded successfully' });
  } catch (error) {
    logError('Failed to upload file to OneDrive', error as Error, { userId: req.params.userId, fileName: req.body.fileName });
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

/**
 * List files in a OneDrive folder
 * @route GET /api/onedrive/files/:userId
 * @query {string} [oneDrivePath] - Optional OneDrive path (defaults to /AISecretary)
 */
router.get('/files/:userId', async (req, res) => {
  try {
    const microsoftService = getMicrosoftService();
    const { userId } = req.params;
    const { oneDrivePath } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const files = await microsoftService.listFiles(userId, oneDrivePath as string);

    logBusiness('onedrive_files_listed', userId, { oneDrivePath, fileCount: files.length });
    res.json({ success: true, files, oneDrivePath, count: files.length, message: 'Files retrieved successfully' });
  } catch (error) {
    logError('Failed to list OneDrive files', error as Error, { userId: req.params.userId, oneDrivePath: req.query.oneDrivePath });
    res.status(500).json({ error: 'Failed to list files' });
  }
});

/**
 * Download a file from OneDrive
 * @route GET /api/onedrive/download/:userId/:fileName
 * @query {string} [oneDrivePath] - Optional OneDrive path (defaults to /AISecretary)
 */
router.get('/download/:userId/:fileName', async (req, res) => {
  try {
    const microsoftService = getMicrosoftService();
    const { userId, fileName } = req.params;
    const { oneDrivePath } = req.query;

    if (!userId || !fileName) {
      return res.status(400).json({ error: 'userId and fileName are required' });
    }

    const fileBuffer = await microsoftService.downloadFile(userId, fileName, oneDrivePath as string);

    if (!fileBuffer) {
      return res.status(404).json({ error: 'File not found or failed to download' });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', microsoftService.determineMimeType(fileName));
    res.send(fileBuffer);
  } catch (error) {
    logError('Failed to download file from OneDrive', error as Error, { userId: req.params.userId, fileName: req.params.fileName });
    res.status(500).json({ error: 'Failed to download file' });
  }
});

/**
 * Delete a file from OneDrive
 * @route DELETE /api/onedrive/files/:userId/:fileName
 * @query {string} [oneDrivePath] - Optional OneDrive path (defaults to /AISecretary)
 */
router.delete('/files/:userId/:fileName', async (req, res) => {
  try {
    const microsoftService = getMicrosoftService();
    const { userId, fileName } = req.params;
    const { oneDrivePath } = req.query;

    if (!userId || !fileName) {
      return res.status(400).json({ error: 'userId and fileName are required' });
    }

    await microsoftService.deleteFile(userId, fileName, oneDrivePath as string);

    logBusiness('onedrive_file_deleted', userId, { fileName, oneDrivePath });
    res.json({ success: true, fileName, oneDrivePath, message: 'File deleted successfully' });
  } catch (error) {
    logError('Failed to delete OneDrive file', error as Error, { userId: req.params.userId, fileName: req.params.fileName });
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

export default router;
