# GitHub Pages Troubleshooting Guide

## Common Issues and Solutions

### 1. **Browser Caching**
GitHub Pages aggressively caches files. Try:
- **Hard refresh**: `Ctrl+Shift+R` (Windows/Linux) or `Cmd+Shift+R` (Mac)
- **Clear browser cache** for the GitHub Pages site
- **Incognito/Private window** to test without cache
- Add cache-busting query string: `index.html?v=2`

### 2. **File Path Case Sensitivity**
GitHub Pages (Linux-based) is case-sensitive, Windows is not.
- ✅ All files are lowercase: `index.html`, `app.js`, `data.js`, `styles.css`
- ✅ All references in HTML are lowercase
- If you have any mixed-case files, rename them to lowercase

### 3. **Script Loading Order**
The scripts must load in this order:
```html
<script src="data.js"></script>  <!-- Must load first -->
<script src="app.js"></script>    <!-- Depends on data.js -->
```
✅ This is correct in your `index.html`

### 4. **GitHub Pages Branch Configuration**
- Ensure files are on the correct branch:
  - **Main branch**: `main` or `master`
  - **Or**: `gh-pages` branch
- Check Settings → Pages in your GitHub repo to see which branch is configured

### 5. **Console Errors**
Open browser DevTools (F12) and check:
- **Console tab**: Look for JavaScript errors
- **Network tab**: Verify all files load (status 200)
- **Sources tab**: Check if files are accessible

### 6. **File Encoding**
All files should be UTF-8 encoded:
- ✅ HTML has `<meta charset="UTF-8">`
- Ensure your editor saves files as UTF-8

### 7. **Missing Files**
Verify all files are committed and pushed:
- `index.html`
- `app.js`
- `data.js`
- `styles.css`

### 8. **HTTPS/HTTP Mixed Content**
If you see mixed content warnings:
- GitHub Pages serves over HTTPS
- All resources should load over HTTPS (they do in your case - all relative paths)

### 9. **JavaScript Errors in Production**
Check for:
- **Undefined variables**: Might work locally if you have browser extensions
- **Console.log statements**: Too many can slow down execution
- **Timing issues**: GitHub Pages might load slower, causing race conditions

### 10. **Debugging Steps**
1. Open GitHub Pages site
2. Press F12 to open DevTools
3. Go to **Console** tab - look for red errors
4. Go to **Network** tab - refresh page, check if all files load
5. Check **Sources** tab - verify files are accessible

## Quick Fixes to Try

### Option 1: Add Cache-Busting
Add version query strings to force reload:
```html
<link rel="stylesheet" href="styles.css?v=2">
<script src="data.js?v=2"></script>
<script src="app.js?v=2"></script>
```

### Option 2: Verify File Names
Double-check all file names are exactly:
- `index.html` (not `Index.html` or `INDEX.HTML`)
- `app.js` (not `App.js` or `APP.JS`)
- `data.js` (not `Data.js` or `DATA.JS`)
- `styles.css` (not `Styles.css` or `STYLES.CSS`)

### Option 3: Check GitHub Repository
1. Go to your GitHub repository
2. Click on each file to verify they exist
3. Check the file contents are correct
4. Verify the branch matches your Pages settings

### Option 4: Test Direct File Access
Try accessing files directly:
- `https://yourusername.github.io/repo-name/index.html`
- `https://yourusername.github.io/repo-name/app.js`
- `https://yourusername.github.io/repo-name/data.js`
- `https://yourusername.github.io/repo-name/styles.css`

If any return 404, that file isn't deployed correctly.

## Most Likely Issues

Based on your description ("works locally but not on GitHub Pages"), the most common causes are:

1. **Browser caching old version** (90% of cases)
   - Solution: Hard refresh or clear cache

2. **Console errors not visible locally**
   - Solution: Check browser console on GitHub Pages

3. **File not committed/pushed**
   - Solution: Verify all files are in the repository

4. **Wrong branch for GitHub Pages**
   - Solution: Check Pages settings in GitHub repo

## Next Steps

1. Open your GitHub Pages site
2. Open DevTools (F12)
3. Check Console for errors
4. Check Network tab to see which files fail to load
5. Share the error messages you see
