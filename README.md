# Secretary AI 🤖

A WhatsApp-centric personal assistant for executives that intelligently manages notes, calendar events, file uploads, and maintains long-term memory using advanced AI.

## 🚀 Features

- **📝 Smart Notes & Tasks**: AI-powered categorization with priority detection
- **📅 Calendar Integration**: Create/manage Google Calendar events via WhatsApp
- **📁 File Management**: Upload/download files to/from Microsoft OneDrive
- **🧠 Long-term Memory**: Persistent conversation and context memory using mem0
- **🔗 Link Code System**: Secure browser extension to WhatsApp ID binding
- **⏰ Daily Summaries**: Automated morning task summaries
- **🔐 OAuth Integration**: Secure Google & Microsoft authentication

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   WhatsApp      │    │   Secretary AI  │    │   Chrome        │
│   Business API  │◄──►│   Backend       │◄──►│   Extension     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                    ┌─────────┼─────────┐
                    │         │         │
            ┌───────▼───┐ ┌───▼───┐ ┌───▼────┐
            │ Google    │ │ MS    │ │ mem0   │
            │ Calendar  │ │ Graph │ │ Memory │
            └───────────┘ └───────┘ └────────┘
```

## 📋 Prerequisites

- **Node.js** 20+ with pnpm
- **Docker** & Docker Compose
- **PostgreSQL** 15+ (via Docker)
- **Redis** 7+ (via Docker)
- **WSL2** (Windows users)

### 🔧 WSL2 + Docker Desktop Setup (Windows)

```powershell
# Enable WSL2
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart

# Install Docker Desktop with WSL2 backend
# https://docs.docker.com/desktop/windows/wsl/
```

## 🚀 Quick Start

### 1. Repository Setup
```bash
git clone <repository>
cd AISecretary
git checkout dev
pnpm install
```

### 2. Environment Configuration
```bash
cp .env.example .env
# Edit .env with your API keys and configuration
```

### 3. Database Setup
```bash
# Start PostgreSQL and Redis
pnpm dev:win  # Windows with Docker
# OR
docker-compose up -d && pnpm dev  # Linux/macOS
```

### 4. Development
```bash
# Run development server
pnpm dev

# Run tests
pnpm test

# Run linting
pnpm lint

# Type checking
pnpm typecheck
```

## 🌐 API Endpoints

### WhatsApp Webhook
- `POST/GET /webhook/whatsapp` - WhatsApp message handling

### OAuth Authentication
- `GET /oauth/google/callback` - Google OAuth callback
- `GET /oauth/microsoft/callback` - Microsoft OAuth callback
- `GET /oauth/google/init/:userId` - Initiate Google auth
- `GET /oauth/microsoft/init/:userId` - Initiate Microsoft auth
- `GET /oauth/status/:userId` - Check connection status

### Extension API
- `POST /api/link-code` - Generate 6-digit link code
- `GET /api/user/:waId/status` - Check user linking status
- `PUT /api/user/:userId/settings` - Update user settings
- `DELETE /api/user/:userId` - Unlink user account

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `APP_PORT` | Server port | ✅ |
| `POSTGRES_URL` | Database connection | ✅ |
| `REDIS_URL` | Redis connection | ✅ |
| `WHATSAPP_TOKEN` | WhatsApp Business token | ✅ |
| `GOOGLE_CLIENT_ID` | Google OAuth client | ✅ |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | ✅ |
| `MS_CLIENT_ID` | Microsoft OAuth client | ✅ |
| `MS_CLIENT_SECRET` | Microsoft OAuth secret | ✅ |
| `OPENROUTER_API_KEY` | OpenRouter AI API key | ✅ |
| `MEMORY_API_URL` | mem0 memory backend URL | ✅ |
| `MEMORY_PASSWORD` | mem0 authentication | ✅ |
| `DEFAULT_TIMEZONE` | Default user timezone | ❌ |

## 🧪 Testing

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage

# Run specific test file
pnpm test notes.test.ts

# Watch mode
pnpm test --watch
```

### Test Coverage Requirements
- **Minimum**: 80% coverage across all metrics
- **Branches**: 80%
- **Functions**: 80%
- **Lines**: 80%
- **Statements**: 80%

## 🎯 Usage Examples

### Scenario A: Note Management
```
User: "note check sulphur row B-12"
Bot: "✅ Note saved under Maintenance → check sulphur row B-12"
```

### Scenario B: Calendar Events
```
User: "create event tomorrow 09:00 budget sync"
Bot: "📅 Budget sync event created for tomorrow 9:00 AM"
```

### Scenario C: File Upload
```
User: [sends image]
Bot: "📁 File uploaded to OneDrive! Access: https://..."
```

### Scenario D: Daily Summary
```
Bot: "🌅 Good morning! Here's your daily summary:
🔴 Overdue Tasks (2):
1. Check car oil change
2. Submit expense report
📅 Today's Tasks (1):
1. Team meeting at 2 PM"
```

## 🏗️ Development

### Project Structure
```
├── backend/                 # Node.js TypeScript backend
│   ├── controllers/        # Express route controllers
│   ├── services/          # Business logic services
│   ├── types/             # TypeScript type definitions
│   ├── utils/             # Utility functions
│   └── tests/             # Unit and integration tests
├── extension/              # Chrome extension
│   ├── manifest.json      # Extension manifest
│   ├── popup.html         # Extension popup UI
│   └── background.js      # Service worker
├── infra/                 # Infrastructure configuration
│   └── sql/               # Database schema
└── shared/                # Shared types and utilities
```

### Key Services

- **WhatsAppService**: Handles Business API integration
- **GoogleCalendarService**: Manages Google Calendar OAuth & events
- **MicrosoftGraphService**: Handles OneDrive file operations
- **MemoryService**: Long-term memory with mem0 backend
- **NotesService**: Smart note categorization and management
- **FeatherAgentService**: AI agent with tool calling
- **LinkingService**: User account linking and management
- **SchedulerService**: Daily summaries and cleanup tasks

### Smart Note Manager Tool

The AI agent uses a structured tool for note management:

```typescript
{
  "name": "smart_note_manager",
  "parameters": {
    "action": "add" | "list" | "complete",
    "text": "Note content",
    "due": "ISO date or 'today'|'tomorrow'", 
    "priority": "LOW" | "MED" | "HIGH",
    "id": "note-id-for-completion"
  }
}
```

## 🔐 Security

- **Helmet**: Security headers and CSP
- **CORS**: Configurable allowed origins
- **OAuth**: Secure Google/Microsoft integration
- **Input Validation**: Zod schema validation
- **Rate Limiting**: WhatsApp API rate limiting
- **Encrypted Tokens**: Secure token storage
- **File Size Limits**: 25MB WhatsApp media limit

## 📊 Monitoring & Logging

- **Winston**: Structured logging with daily rotation
- **Health Checks**: `/health` endpoint
- **Business Events**: Tracked user actions
- **Performance**: HTTP request timing
- **Errors**: Comprehensive error logging with context

## 🚢 Deployment

### CI/CD Pipeline
```bash
# Automated via GitHub Actions
- Lint & Type Check
- Unit Tests (≥80% coverage)
- Security Audit
- Build & Deploy
```

### Production Environment
- **Security**: Helmet, CORS, input validation
- **Performance**: Redis caching, connection pooling
- **Reliability**: Graceful shutdown, health checks
- **Monitoring**: Structured logging, error tracking

## 🤝 Contributing

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** changes (`git commit -m 'Add amazing feature'`)
4. **Push** to branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Standards
- **TypeScript**: Strict mode enabled
- **ESLint**: Airbnb configuration
- **Prettier**: Code formatting
- **Vitest**: Testing framework
- **Conventional Commits**: Commit message format

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Documentation**: [API Docs](https://api.secretary.ai/docs)
- **Discord**: [Community Chat](https://discord.gg/secretary-ai)

---

**Built with ❤️ using TypeScript, Node.js, and modern AI technologies**