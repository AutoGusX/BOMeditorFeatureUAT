# BOM Editor Demo Application

A demo/mockup application that simulates the Chrome extension experience for editing Bill of Materials (BOM) in Fusion Manage. This application is designed to be deployed to GitHub Pages for customer feedback and validation.

## Features

- **Hierarchical BOM View**: Display BOM items in a tree structure with parent-child relationships
- **Cost Roll-Up Calculations**: Automatic calculation of total costs, part costs, and factory costs based on quantities and hierarchy
- **Drag and Drop**: Reorder items, change hierarchy, and add items from search results
- **Search Functionality**: Search sidebar with filters and detailed item information
- **Template Mode**: Overlay template BOM with filled/unfilled states based on classification matching
- **Item Management**: Add, swap, promote, and create new items
- **Change Tracking**: Visual indicators (green highlights) for modified items
- **Commit Flow**: Summary screen showing all changes with progress indicator

## File Structure

All files are in the root directory for easy GitHub Pages deployment:

```
/
├── index.html          (Main HTML structure)
├── styles.css          (Dark theme styling)
├── app.js              (Application logic)
├── data.js             (Demo data - BOM items, search items, templates)
└── README.md           (This file)
```

## Deployment to GitHub Pages

### Option 1: Manual Upload

1. Create a new repository on GitHub
2. Upload all files (index.html, styles.css, app.js, data.js) to the root of the repository
3. Go to repository Settings → Pages
4. Select the branch containing your files (usually `main` or `master`)
5. Select the root folder (`/`)
6. Click Save
7. Your site will be available at `https://[username].github.io/[repository-name]`

### Option 2: Using Git

```bash
# Initialize git repository
git init

# Add all files
git add index.html styles.css app.js data.js README.md

# Commit
git commit -m "Initial commit - BOM Editor Demo"

# Add remote (replace with your repository URL)
git remote add origin https://github.com/[username]/[repository-name].git

# Push to GitHub
git branch -M main
git push -u origin main
```

Then enable GitHub Pages in repository settings as described above.

## Usage

### Basic Operations

1. **View BOM**: The main table displays all BOM items in hierarchical structure
2. **Edit Quantity**: Click on quantity field and enter new value
3. **Search Items**: Use the search bar in the right sidebar to find items
4. **Add Items**: Drag items from search results into the BOM table
5. **Reorder Items**: Drag BOM items to reorder or change parent

### Template Mode

1. Click "Template Mode" button in the header
2. Template items appear as overlay on the BOM table
3. **Filled items** (green) match existing BOM items by classification
4. **Unfilled items** (gray, dashed) need items of that classification
5. Hover over unfilled items to see actions:
   - **🔍 Search**: Search for items of that classification
   - **Promote**: Add the template item to the BOM
   - **Create**: Create a new item with that classification
6. Click "Promote All Unfilled Items" to add all template items at once

### Swap Items

1. Hover over a BOM item to see the "Swap" button
2. Click "Swap" - the item will be highlighted and search sidebar will pulse
3. Search for replacement item
4. Click on the item in search results to complete the swap

### Save/Commit Changes

1. Click "Save" button in the top right
2. Review the summary of all changes:
   - Added items
   - Removed items
   - Quantity changes
   - Hierarchy changes
   - Swapped items
3. Click "Commit" to save changes
4. Watch the progress indicator as changes are committed
5. After completion, change indicators (green highlights) will clear

## Demo Data

The application includes demo data with bicycle-themed classifications:

- **Frame Components**: Frame, Handlebar, Seat Post, Fork, Stem
- **Wheel Components**: Rim, Spoke, Hub, Tire, Tube, Valve
- **Gear Train Components**: Chain, Derailleurs, Crankset, Cassette, Pedals

## Browser Compatibility

- Chrome (latest) - Primary target
- Firefox (latest)
- Edge (latest)
- Safari (latest)

## Technical Notes

- **No Backend**: All functionality is client-side only
- **No API Calls**: All data is hardcoded in `data.js`
- **State Management**: Uses in-memory state with localStorage for session persistence (optional)
- **Drag and Drop**: Uses HTML5 Drag and Drop API
- **Cost Calculations**: Recursive calculation through hierarchy with quantity multiplication

## Customization

To customize the demo data, edit `data.js`:

- `initialBomItems`: Starting BOM items
- `searchItems`: Available items in search
- `templateBom`: Template BOM items for template mode

## Support

This is a demo application for customer feedback. For questions or issues, contact the development team.
