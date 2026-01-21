# BOM Editor Demo App - Specification Document

## Overview
This document specifies the requirements for a demo/mockup application that simulates the Chrome extension experience for editing Bill of Materials (BOM) in Fusion Manage. The demo will be deployed to GitHub Pages and will use static demo data to showcase the UI/UX without any backend integration.

## Purpose
- Provide customers with a visual and interactive preview of the BOM editing experience
- Gather feedback on UI/UX, button behaviors, and overall look and feel
- Validate design decisions before full Chrome extension deployment
- Demonstrate hierarchical BOM editing with cost roll-up calculations
- Showcase template-based BOM editing workflow

## Technical Requirements

### Deployment
- **Platform**: GitHub Pages
- **File Structure**: Flat structure (all files in root directory)
- **No Build Process**: Static HTML, CSS, and JavaScript files only
- **No Dependencies**: Vanilla JavaScript or minimal external libraries (CDN only if needed for drag-and-drop)

### Data
- **Demo Data**: Hardcoded mock BOM data in JavaScript
- **No API Calls**: All interactions are simulated with local state management
- **No Backend**: Fully client-side application
- **Session Persistence**: Use localStorage to maintain state during session

## Visual Design Requirements

### Theme
- **Dark Mode**: Dark background with white/light text (matching Fusion Manage aesthetic)
- **Color Accents**: Blue accents for interactive elements and buttons
- **Professional Appearance**: Clean, modern interface matching the provided screenshot

### Layout
- **Main Content Area (Left)**: BOM table/list view with hierarchical structure
- **Search Sidebar (Right)**: Fixed-width sidebar containing search functionality and results
- **Top Header**: Contains view controls, mode toggles, cost totals, and action buttons
- **Responsive**: Optimized for desktop viewing (minimum 1200px width recommended)

## Functional Requirements

### 1. BOM List View

#### Columns
The BOM table must display the following columns:
- **Hierarchy Number**: Numeric hierarchy indicator (e.g., "1", "1.1", "1.2", "2.1", "2.2.1") showing the position in the BOM structure
- **Hierarchy Indicator**: Visual tree/expandable icon showing parent-child relationships
- **Descriptor**: Item name/description (e.g., "002771 - EMBER Printer [REV:w]")
- **URN**: Unique Resource Name (can be truncated with ellipsis)
- **DMS ID**: Document Management System ID
- **Quantity**: Editable quantity field
- **Part Cost**: Cost per unit for the part
- **Factory Cost**: Factory cost per unit
- **Classification**: Category/type of component with granular sub-classifications (e.g., "Frame Component - Frame", "Wheel Component - Front Wheel", "Gear Train Component - Chain")

#### Hierarchical Structure
- Items must be displayed in a hierarchical tree structure
- Parent items can have child items (sub-assemblies)
- Visual indentation to show hierarchy levels
- Expand/collapse functionality for parent items
- Items can be reordered and moved between parents via drag-and-drop

#### Cost Roll-Up Calculations
- **Part Cost Roll-Up**: Sum of (quantity × part cost) for all items in the BOM, calculated hierarchically
- **Factory Cost Roll-Up**: Sum of (quantity × factory cost) for all items in the BOM, calculated hierarchically
- **Total Cost**: Display of total cost roll-up in the header
- **Dynamic Updates**: Costs must recalculate automatically when:
  - Items are added to the BOM
  - Items are removed from the BOM
  - Quantities are changed
  - Items are moved in the hierarchy (affecting parent quantities)

#### Cost Display
- Header should show: `Total Cost: $X.XX` (calculated roll-up)
- Individual item costs displayed in table columns
- Cost calculations should handle hierarchical quantities (child quantities multiplied by parent quantities)

### 2. Drag and Drop Functionality

#### Reordering Items
- Users can click and drag BOM items to reorder them within the same parent
- Visual feedback during drag (ghost image, drop indicators)
- Items maintain their hierarchy level when reordered

#### Changing Hierarchy
- Users can drag child items to different parent items
- Visual drop zones to indicate valid drop targets
- When an item is moved to a new parent, it becomes a child of that parent
- Hierarchy structure updates immediately

#### Adding from Search
- Users can drag items from the search results sidebar into the BOM table
- Drop zones indicate where items can be added (as new items or as children)
- Dropped items are added to the BOM with default quantity of 1
- Newly added items should be highlighted in green (change indicator)

### 3. Search Functionality

#### Search Sidebar
- **Location**: Right-hand side of the screen, fixed-width panel
- **Search Input**: Prominent search bar at the top of the sidebar
- **Search Filters**: Radio buttons for filtering:
  - `Latest` (default selected)
  - `All`
  - `Working`
- **Search Button**: Blue button to execute search
- **Results Count**: Display "Showing X of Y results"

#### Search Results Display
- Scrollable list of search result items
- Each result item card should display:
  - Item image/icon (placeholder or truncated)
  - Part number (truncated if long, e.g., "0027...")
  - Full descriptor (e.g., "002771 - EMBER Printer")
  - Item ID and revision (e.g., "#002771 [REV:w]")
  - Full URN
  - **Part Cost**: Same as BOM table
  - **Factory Cost**: Same as BOM table
  - **Classification**: Same as BOM table

#### Search Data
- Fictitious search data with 50-100 items
- Mix of different classifications (Frame, Wheel, Gear Train components)
- Realistic part numbers, descriptions, and costs
- Search should filter by text matching descriptor, part number, or classification

#### Drag from Search
- Search result items are draggable
- Can be dropped into BOM table at any position
- When dropped, item is added to BOM with its properties (cost, classification, etc.)

### 4. Change Indicators

#### Visual Feedback for Changes
- **Green Highlight**: Items that have been modified should have a green border/highlight
- Changes that trigger green highlight:
  - Quantity changed
  - New item added to BOM
  - Item rearranged (moved in hierarchy or reordered)
  - Item swapped/replaced
- Highlight persists until changes are committed or reset
- Visual distinction should be clear but not overwhelming

### 5. Template Mode

#### Activation
- Toggle button/switch in the header to activate/deactivate template mode
- When activated, template mode overlays the current BOM view

#### Template Selection
- User can choose a BOM template from a dropdown or selection dialog
- Template represents an existing BOM/product that serves as a reference
- For demo purposes, use bicycle-related templates with granular classifications:
  - **Frame Components**: Frame Component - Frame, Frame Component - Handlebar, Frame Component - Seat Post, etc.
  - **Wheel Components**: Wheel Component - Front Wheel, Wheel Component - Rear Wheel, etc.
  - **Gear Train Components**: Gear Train Component - Chain, Gear Train Component - Crankset, Gear Train Component - Cassette, etc.

#### Template Underlay Visualization
- Template items appear as an underlay to the current BOM
- **Template Source**: Each template item represents an actual item from a template BOM (source BOM)
- **Template Display**: Each template bucket should display in a columnar format aligned with the BOM table:
  - **Classification Column**: The classification required (e.g., "Frame Component - Frame", "Wheel Component - Front Wheel")
  - **Descriptor Column**: The source item descriptor from the template BOM (e.g., "Main Frame", "Front Wheel")
  - Columns align with the BOM table columns for easy visual comparison
  - Visual indication of filled/unfilled state
- **Filled Items**: If a BOM item matches the template item's classification and is present in the BOM, show it normally (filled state - green border)
- **Unfilled Items**: If no BOM item matches a template item's classification, show as:
  - Grayed out appearance
  - Dashed border outline
  - Classification and descriptor displayed in separate columns for clarity
  - Ready to receive an item of that classification
  - Clickable to initiate search by classification
  - Accepts drag-and-drop from search results or BOM items
  - Action buttons (Search, Promote, Create) appear on the right side of the bucket on hover

#### Template Mode Interactions

##### Click Actions on Unfilled Template Buckets
When clicking on an unfilled template bucket:
- **Search by Classification**: Clicking the template bucket initiates search filtered by that bucket's classification
- Search sidebar highlights/focuses to draw attention
- Search results show only items matching that classification
- User can then drag an item from search results into the template bucket

##### Hover Actions on Unfilled Items
When hovering over an unfilled template item, display action buttons:

1. **Magnifying Glass Icon (Search)**
   - Appears on hover
   - Clicking initiates search filtered by that item's classification
   - Search sidebar highlights/focuses to draw attention
   - Search results show only items matching that classification
   - **Alternative**: Clicking the template bucket itself also initiates search

2. **Promote Button**
   - Appears on hover
   - Clicking promotes the template item (source item from template BOM) into the current BOM
   - The template item becomes a real BOM item with all its properties (descriptor, costs, etc.)
   - Item transitions from grayed-out (unfilled) to normal (filled) state
   - Item gets green highlight (change indicator)

3. **Create New Item Button**
   - Appears on hover
   - Clicking opens a modal/dialog to create a new item
   - Pre-filled with the classification from the template
   - User must provide:
     - Part number/descriptor
     - Part cost
     - Factory cost
     - Additional properties (optional)
   - Created item is added to BOM with green highlight

##### Drag and Drop into Template Buckets
- Users can drag items from search results into unfilled template buckets
- Users can drag BOM items into unfilled template buckets (if classification matches)
- When an item is dropped into a template bucket:
  - Item is added to BOM (if from search) or moved to match template position
  - Template bucket transitions from unfilled to filled state
  - Item gets green highlight (change indicator)
  - Cost roll-ups update

##### Promote All Unfilled Items
- Button in the top header: "Promote All Unfilled Items"
- Only visible when template mode is active
- Clicking promotes all unfilled template buckets into the BOM at once
- Each promoted item uses the source item from the template BOM (descriptor, costs, etc.)
- All promoted items get green highlights (change indicators)
- Template buckets transition from unfilled to filled state
- Cost roll-ups update accordingly

### 6. Swap/Replace Functionality

#### Swap Workflow
1. User hovers over a BOM item (not template item)
2. "Swap" or "Replace" button appears
3. User clicks the swap button
4. BOM item enters "swap mode" (visual indicator, e.g., highlighted border)
5. Search sidebar highlights/pulses to draw user attention
6. User searches for replacement item
7. User clicks on an item in the search results
8. Original item is replaced with the selected item
9. Replaced item gets green highlight (change indicator)
10. Cost roll-ups update

#### Visual Feedback
- Item in swap mode should have distinct visual state
- Search sidebar should have attention-drawing highlight (pulse, glow, or color change)
- Clear indication that user should select from search results

### 7. Quantity Editing
- Quantity fields should be editable inline in the table
- Can be numeric input or increment/decrement buttons
- Changes trigger:
  - Green highlight on the item
  - Cost roll-up recalculation
  - Parent quantity calculations (if applicable)

### 8. Save/Commit Changes Flow

#### Save Button
- Located in top right corner of header
- Label: "Save" or "Commit Changes"
- Prominent button (green/blue accent color)

#### Summary Screen
When user clicks Save/Commit:
1. Modal or full-screen overlay appears
2. Displays comprehensive summary of all changes:
   - **Added Items**: List of items added to BOM
     - Show item descriptor, classification, quantity, costs
   - **Removed Items**: List of items removed from BOM
     - Show item descriptor, classification
   - **Quantity Changes**: List of items with quantity modifications
     - Show old quantity → new quantity
   - **Hierarchy Changes**: List of items that were moved/reorganized
     - Show old parent → new parent, or old position → new position

3. Summary should be organized and easy to scan
4. Each change type should have its own section
5. Visual indicators (icons, colors) for different change types

#### Commit Action
- "Commit" button on the summary screen
- Clicking commit initiates the save process

#### Progress Indicator
After clicking Commit:
1. Display progress message: "X of Y changes committed"
2. Progress bar showing completion percentage
3. Animate progress from 0% to 100%
4. Update counter as progress advances (e.g., "0 of 5", "1 of 5", "2 of 5", etc.)
5. No actual data needs to be saved, but visual feedback should be realistic
6. After completion, show success message or return to BOM view
7. Green highlights on changed items should clear after successful commit

## Demo Data Structure

### BOM Items
```javascript
{
  id: "unique-id",
  descriptor: "002771 - EMBER Printer [REV:w]",
  urn: "urn:adsk.plm:tenant.workspace.item:ADSKGUSQUADE202...",
  dmsId: "14669",
  quantity: 1,
  partCost: 125.50,
  factoryCost: 95.00,
  classification: "Frame Component", // or "Wheel Component", "Gear Train Component"
  parentId: null, // null for top-level items, ID of parent for children
  level: 0, // hierarchy level (0 = top, 1 = child, etc.)
  hasChanged: false // for green highlight tracking
}
```

### Search Result Items
Same structure as BOM items, plus:
- Image/icon placeholder
- Available for dragging into BOM

### Template Items
```javascript
{
  id: "template-id",
  classification: "Frame Component",
  required: true,
  filled: false, // true if matching BOM item exists
  matchingBomItemId: null // ID of BOM item that fills this template slot
}
```

### Classifications (Bicycle Theme)
- **Frame Components**: Frame, Handlebar, Seat Post, Fork, Stem
- **Wheel Components**: Rim, Spoke, Hub, Tire, Tube, Valve
- **Gear Train Components**: Chain, Front Derailleur, Rear Derailleur, Crankset, Cassette, Pedal

## UI/UX Requirements

### Design Principles
- **Dark Theme**: Match Fusion Manage dark mode aesthetic
- **Professional**: Clean, modern interface
- **Intuitive**: Clear visual hierarchy and interaction patterns
- **Responsive Feedback**: Immediate visual response to all interactions

### Visual Elements
- **Color Scheme**: 
  - Dark background (#1a1a1a or similar)
  - White/light text for readability
  - Blue accents for interactive elements (#007bff or similar)
  - Green highlights for changed items (#28a745 or similar)
  - Gray for unfilled template items (#6c757d or similar)
- **Typography**: Clear, readable fonts (system fonts or web-safe fonts)
- **Icons**: 
  - Magnifying glass for search
  - Drag handle for draggable items
  - Tree/expand icons for hierarchy
  - Action icons (promote, swap, create)
- **Buttons**: Clear call-to-action buttons with hover states
- **Tables**: Clean, organized table with proper spacing and alignment
- **Modals/Dialogs**: Overlay modals for create item, summary screen
- **Loading States**: Progress indicators for commit process

### Interactions
- **Hover Effects**: Visual feedback on all interactive elements
- **Click Feedback**: Immediate visual response to clicks
- **Drag Feedback**: Ghost image, drop zones, visual indicators
- **Transitions**: Smooth animations for state changes (200-300ms)
- **Form Validation**: Visual indicators for required fields
- **Focus States**: Clear focus indicators for keyboard navigation

## File Structure (Flat)

```
/
├── index.html          (Main entry point)
├── styles.css          (All styles - dark theme)
├── app.js              (Main application logic)
├── data.js             (Demo data - BOM items, search items, templates)
└── README.md           (Deployment instructions)
```

## Browser Compatibility
- Chrome (latest) - Primary target
- Firefox (latest)
- Edge (latest)
- Safari (latest)

## Performance Requirements
- Fast initial load (< 2 seconds)
- Smooth drag-and-drop interactions (60fps)
- Efficient rendering of hierarchical table (virtual scrolling if > 100 items)
- Responsive UI (no lag on interactions)

## Testing Requirements
- All drag-and-drop operations work correctly
- Cost roll-ups calculate accurately
- Template mode displays correctly
- All hover actions appear/disappear appropriately
- Search functionality filters correctly
- Change indicators (green highlights) work for all change types
- Commit flow displays accurate summary and progress
- All buttons and interactions are functional
- Visual states are clear and consistent

## Implementation Notes

### Cost Calculation Logic
- Calculate costs recursively through hierarchy
- Child quantities are multiplied by parent quantities
- Roll-up = sum of (item quantity × parent quantities × item cost) for all items

### State Management
- Track original BOM state vs. current state
- Track all changes (added, removed, modified, moved)
- Use this tracking for summary screen and change indicators

### Drag and Drop Library
- Consider using HTML5 Drag and Drop API (native)
- Or lightweight library like SortableJS (CDN) if needed
- Ensure smooth performance with hierarchical structure

## Out of Scope
- Actual API integration with Fusion Manage
- Real data persistence (beyond session localStorage)
- Authentication/authorization
- Real-time collaboration
- Export functionality
- Advanced filtering/sorting beyond basic search
- Undo/redo functionality (for this demo)

## Success Criteria
- Customer can navigate through all major features
- All UI elements are visible and functional
- Drag-and-drop works smoothly for reordering and hierarchy changes
- Cost roll-ups calculate and update correctly
- Template mode clearly shows filled vs. unfilled items
- All hover actions (promote, search, create, swap) work as specified
- Change indicators (green highlights) accurately reflect modifications
- Commit flow provides clear summary and realistic progress feedback
- The experience accurately represents the intended Chrome extension UX
- The demo is easy to deploy and share via GitHub Pages
- The demo provides sufficient context for customer feedback

## Next Steps
1. Review and approve this specification
2. Implement the demo application according to this spec
3. Test all interactions, calculations, and visual states
4. Deploy to GitHub Pages
5. Gather customer feedback
