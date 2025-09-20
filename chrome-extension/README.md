# AI Secretary Chrome Extension

A modern Chrome extension for AI Secretary with glassmorphism UI design, featuring OAuth integration and WhatsApp verification.

## 🚀 Features

- **Modern Glassmorphism UI**: Beautiful, modern interface with backdrop blur effects
- **OAuth Integration**: Google and Microsoft authentication
- **WhatsApp Verification**: Phone number verification via WhatsApp
- **Local Assets**: All assets are local for Chrome Store compliance
- **Responsive Design**: Optimized for Chrome extension popup dimensions

## 📁 Project Structure

```
chrome-extension/
├── public/                 # Built extension files
│   ├── icons/             # Extension icons (PNG + SVG)
│   ├── lib/               # Third-party libraries
│   ├── popup.html         # Main popup interface
│   ├── popup.min.css      # Built Tailwind CSS
│   ├── popup.bundle.js    # Built JavaScript
│   └── manifest.json      # Extension manifest
├── src/                   # Source files
│   ├── js/
│   │   └── popup.js       # Popup logic
│   └── css/
│       └── tailwind.css   # Tailwind source
├── scripts/               # Build and utility scripts
├── package.json           # Dependencies and scripts
└── tailwind.config.js     # Tailwind configuration
```

## 🛠️ Development Setup

### Prerequisites
- Node.js 16+ 
- npm or pnpm

### Installation
```bash
cd chrome-extension
npm install
```

### Build Commands

```bash
# Build Tailwind CSS (local development)
npm run build:css

# Build JavaScript bundle
npm run build:js

# Build everything for production
npm run build

# Watch mode for development
npm run dev
```

### Icon Generation
```bash
# Generate PNG icons from SVG logo
node scripts/generate-icons.js
```

## 🎨 UI Design

The extension uses a modern glassmorphism design with:
- **Backdrop blur effects** for glass-like appearance
- **Gradient backgrounds** with purple/indigo theme
- **Rounded corners** and subtle shadows
- **Smooth transitions** and hover effects
- **Accessible focus indicators**

### Color Palette
- Primary: Indigo/Purple gradient
- Accent: Emerald green for actions
- Background: White/transparent overlays
- Text: White with opacity variations

## 🔧 Technical Details

### Build Process
1. **Tailwind CSS**: Built locally (not CDN) for Chrome Store compliance
2. **JavaScript**: Bundled with Vite for optimal loading
3. **Assets**: All icons and images are local
4. **Manifest**: Manifest v3 with proper permissions

### Key Files
- `popup.html`: Main interface with semantic HTML
- `popup.min.css`: Purged and minified Tailwind output
- `popup.bundle.js`: Bundled JavaScript with all dependencies
- `manifest.json`: Extension configuration

## 📦 Chrome Store Submission

### Before Submission
1. **Test thoroughly** in Chrome DevTools
2. **Verify all assets** are local (no CDN links)
3. **Check manifest** has correct permissions
4. **Generate icons** in all required sizes (16, 32, 48, 128)
5. **Build production** version with `npm run build`

### Required Assets
- `icons/icon16.png` (16x16)
- `icons/icon32.png` (32x32) 
- `icons/icon48.png` (48x48)
- `icons/icon128.png` (128x128)

### Manifest Requirements
- Manifest v3
- Proper permissions (storage, activeTab)
- Host permissions for your backend
- Correct popup dimensions

## 🐛 Troubleshooting

### Common Issues

**Icons not showing in Chrome:**
- Ensure PNG files exist in correct sizes
- Check manifest.json icon paths
- Verify file permissions

**CSS not updating:**
- Run `npm run build:css` to rebuild Tailwind
- Clear browser cache
- Reload extension in Chrome

**JavaScript errors:**
- Check browser console for errors
- Verify all imports are correct
- Run `npm run build:js` to rebuild bundle

### Development Tips
- Use Chrome DevTools to inspect popup
- Test on different screen sizes
- Verify accessibility with screen readers
- Check performance in Chrome's extension page

## 🔄 Future Development

### Adding New Features
1. **UI Components**: Add to `popup.html` with Tailwind classes
2. **JavaScript Logic**: Add to `src/js/popup.js`
3. **Styling**: Use Tailwind classes or add to `src/css/tailwind.css`
4. **Icons**: Add to `public/icons/` and update references

### Code Style
- Use semantic HTML with proper ARIA labels
- Follow Tailwind utility-first approach
- Add JSDoc comments for functions
- Keep JavaScript modular and maintainable

### Performance
- Minimize bundle size with tree shaking
- Optimize images and icons
- Use efficient CSS selectors
- Lazy load non-critical features

## 📝 Changelog

### v1.0.0
- Initial release with OAuth and WhatsApp features
- Modern glassmorphism UI design
- Local asset build system
- Chrome Store ready

## 🤝 Contributing

1. Follow the existing code style
2. Test changes thoroughly
3. Update documentation as needed
4. Ensure Chrome Store compliance

## 📄 License

[Add your license information here] 