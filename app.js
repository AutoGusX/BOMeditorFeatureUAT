// BOM Editor Application Logic

// Strategy 1: Log load order (data.js should have run first)
if (typeof window.__dataJsLoaded !== 'undefined' && window.__dataJsLoaded) {
    console.log('[BOM Editor] app.js running after data.js. Load order OK.');
} else {
    console.warn('[BOM Editor] app.js running but data.js may not have finished (window.__dataJsLoaded missing). Check that data.js loads before app.js and has no errors.');
}

// UOM constants come from data.js; only set fallbacks if data.js did not load (avoid redeclaration)
if (typeof INTEGER_UOMS === 'undefined') window.INTEGER_UOMS = ["EACH", "PCS", "UNIT"];
if (typeof UOM_VALUES === 'undefined') window.UOM_VALUES = ["EACH", "FT", "IN", "M", "CM", "MM", "L", "GAL", "LB", "KG", "OZ"];

// Helper function to check if UOM requires integer quantity
function requiresIntegerQuantity(uom) {
    if (!uom) return true; // Default to integer if UOM is missing
    var list = typeof INTEGER_UOMS !== 'undefined' ? INTEGER_UOMS : window.INTEGER_UOMS;
    return list ? list.includes(uom.toUpperCase()) : true;
}

// Helper function to validate quantity based on UOM
function validateQuantityByUOM(value, uom) {
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue < 0) {
        return { valid: false, value: null, error: "Quantity must be a positive number" };
    }
    
    if (requiresIntegerQuantity(uom)) {
        if (!Number.isInteger(numValue)) {
            return { valid: false, value: Math.round(numValue), error: "Quantity must be a whole number for " + uom };
        }
        return { valid: true, value: numValue, error: null };
    } else {
        return { valid: true, value: numValue, error: null };
    }
}

// Verify required data is loaded
if (typeof searchItems === 'undefined' || typeof templateBom === 'undefined' || typeof initialBomItems === 'undefined') {
    console.error('CRITICAL ERROR: data.js variables not loaded!', {
        searchItems: typeof searchItems,
        templateBom: typeof templateBom,
        initialBomItems: typeof initialBomItems
    });
    // Provide fallback empty arrays to prevent complete failure
    if (typeof searchItems === 'undefined') window.searchItems = [];
    if (typeof templateBom === 'undefined') window.templateBom = [];
    if (typeof initialBomItems === 'undefined') window.initialBomItems = [];
}

// Undo/Redo: max 10 steps
const UNDO_MAX = 10;

// Application State
const appState = {
    bomItems: [],
    originalBomItems: [],
    searchItems: typeof searchItems !== 'undefined' ? searchItems : [],
    filteredSearchItems: typeof searchItems !== 'undefined' ? searchItems : [],
    templateMode: false,
    templateBom: typeof templateBom !== 'undefined' ? templateBom : [],
    swapMode: false,
    swapItemId: null,
    changes: {
        added: [],
        removed: [],
        quantityChanged: [],
        hierarchyChanged: []
    },
    nextId: 1000,
    undoStack: [],
    redoStack: [],
    itemDetailsVisible: false,
    selectedItemForDetails: null,
    selectedUnfilledClassification: null,
    swapClassificationFilter: null,
    bomFilterVisible: false,
    bomColumnFilters: {
        hierarchyNum: '',
        descriptor: '',
        urn: '',
        dmsId: '',
        uom: '',
        quantity: '',
        partCost: '',
        factoryCost: '',
        classification: ''
    },
    // Global drag state (Strategy 1 & 2)
    dragState: {
        isDragging: false,
        source: null, // 'search' or 'bom'
        draggedId: null,
        draggedItem: null
    }
};

// ----- Undo/Redo helpers -----
function snapshotState() {
    return {
        bomItems: JSON.parse(JSON.stringify(appState.bomItems)),
        changes: JSON.parse(JSON.stringify(appState.changes))
    };
}

function pushUndo() {
    appState.redoStack = [];
    const s = snapshotState();
    appState.undoStack.push(s);
    if (appState.undoStack.length > UNDO_MAX) appState.undoStack.shift();
    updateUndoRedoButtons();
}

function restoreState(snapshot) {
    appState.bomItems = JSON.parse(JSON.stringify(snapshot.bomItems));
    appState.changes = JSON.parse(JSON.stringify(snapshot.changes));
    appState.swapMode = false;
    appState.swapItemId = null;
    updateCosts();
    renderBomTable();
    renderSearchResults();
    updateUndoRedoButtons();
}

function performUndo() {
    if (appState.undoStack.length === 0) return;
    appState.redoStack.push(snapshotState());
    const prev = appState.undoStack.pop();
    restoreState(prev);
}

function performRedo() {
    if (appState.redoStack.length === 0) return;
    appState.undoStack.push(snapshotState());
    const next = appState.redoStack.pop();
    restoreState(next);
}

function updateUndoRedoButtons() {
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    if (undoBtn) {
        undoBtn.disabled = appState.undoStack.length === 0;
        undoBtn.title = appState.undoStack.length === 0 ? 'Undo (no actions)' : `Undo (${appState.undoStack.length} of ${UNDO_MAX})`;
    }
    if (redoBtn) {
        redoBtn.disabled = appState.redoStack.length === 0;
        redoBtn.title = appState.redoStack.length === 0 ? 'Redo (no actions)' : `Redo (${appState.redoStack.length} available)`;
    }
}

// Item Details pane: render content from selected item (BOM or search)
function renderItemDetailsPane() {
    const emptyEl = document.getElementById('itemDetailsEmpty');
    const fieldsEl = document.getElementById('itemDetailsFields');
    if (!emptyEl || !fieldsEl) return;
    const item = appState.selectedItemForDetails;
    if (!item || !appState.itemDetailsVisible) {
        emptyEl.style.display = 'block';
        fieldsEl.style.display = 'none';
        return;
    }
    emptyEl.style.display = 'none';
    fieldsEl.style.display = 'flex';
    const isBom = !!appState.bomItems.find(i => i.id === item.id);
    const rows = [];
    rows.push({ label: 'Source', value: isBom ? 'In BOM' : 'From search', isBadge: true, badgeClass: isBom ? 'bom' : 'search' });
    rows.push({ label: 'Descriptor', value: item.descriptor || '—' });
    rows.push({ label: 'URN', value: item.urn || '—' });
    rows.push({ label: 'DMS ID', value: item.dmsId != null ? String(item.dmsId) : '—' });
    rows.push({ label: 'Classification', value: item.classification || '—' });
    if (item.quantity != null) rows.push({ label: 'Quantity', value: String(item.quantity) });
    rows.push({ label: 'UOM', value: item.uom || '—' });
    rows.push({ label: 'Part Cost', value: item.partCost != null ? '$' + Number(item.partCost).toFixed(2) : '—' });
    rows.push({ label: 'Factory Cost', value: item.factoryCost != null ? '$' + Number(item.factoryCost).toFixed(2) : '—' });
    if (item.level != null) rows.push({ label: 'Level', value: String(item.level) });
    if (item.parentId != null) rows.push({ label: 'Parent ID', value: item.parentId });
    if (item.deviatedFromTemplate) rows.push({ label: 'Note', value: 'Deviated from template' });
    fieldsEl.innerHTML = rows.map(function (r) {
        if (r.isBadge) {
            return '<div class="item-details-badge ' + (r.badgeClass || '') + '">' + (r.value || '') + '</div>';
        }
        return '<div class="item-details-field"><span class="item-details-field-label">' + (r.label || '') + '</span><span class="item-details-field-value">' + (r.value || '') + '</span></div>';
    }).join('');
}

// Update selected state on BOM rows and search results
function updateDetailsSelectionUI() {
    document.querySelectorAll('.bom-item-row.selected-details, .search-result-item.selected-details').forEach(function (el) {
        el.classList.remove('selected-details');
    });
    const item = appState.selectedItemForDetails;
    if (!item || !appState.itemDetailsVisible) return;
    const bomRow = document.querySelector('.bom-item-row[data-item-id="' + item.id + '"]');
    if (bomRow) bomRow.classList.add('selected-details');
    const searchEl = document.querySelector('.search-result-item[data-item-id="' + item.id + '"]');
    if (searchEl) searchEl.classList.add('selected-details');
}

// Initialize Application
function init() {
    // Use demo data from data.js when available (ensures we always use it even if script order differed at appState creation)
    if (typeof initialBomItems !== 'undefined' && Array.isArray(initialBomItems)) {
        appState.bomItems = JSON.parse(JSON.stringify(initialBomItems));
        appState.bomItems.forEach((item, index) => {
            item.hasChanged = false;
            if (item.order === undefined) {
                item.order = index;
            }
        });
        appState.originalBomItems = JSON.parse(JSON.stringify(initialBomItems));
        appState.originalBomItems.forEach((item, index) => {
            item.hasChanged = false;
            if (item.order === undefined) {
                item.order = index;
            }
        });
    } else {
        console.error('CRITICAL: initialBomItems not loaded from data.js');
        return;
    }
    if (typeof searchItems !== 'undefined' && Array.isArray(searchItems)) {
        appState.searchItems = searchItems;
        appState.filteredSearchItems = searchItems;
    }
    if (typeof templateBom !== 'undefined' && Array.isArray(templateBom)) {
        appState.templateBom = templateBom;
    }
    
    renderBomTable();
    applySearchFilters();
    renderSearchResults();
    updateCosts();
    setupEventListeners();
    updateUndoRedoButtons();
    updateCancelSwapButton();
}

// Setup Event Listeners
function setupEventListeners() {
    // Template mode toggle
    const templateToggle = document.getElementById('templateToggle');
    if (templateToggle) {
        templateToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Template toggle clicked');
            toggleTemplateMode();
        });
        console.log('Template toggle listener attached');
    } else {
        console.error('Template toggle button not found!');
    }
    
    // Promote all button
    const promoteAllBtn = document.getElementById('promoteAllBtn');
    if (promoteAllBtn) {
        promoteAllBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Promote all clicked');
            promoteAllUnfilled();
        });
    }
    
    // Undo button
    const undoBtn = document.getElementById('undoBtn');
    if (undoBtn) {
        undoBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            performUndo();
        });
    }
    // Redo button
    const redoBtn = document.getElementById('redoBtn');
    if (redoBtn) {
        redoBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            performRedo();
        });
    }
    // BOM Filters toggle
    const bomFiltersBtn = document.getElementById('bomFiltersBtn');
    if (bomFiltersBtn) {
        bomFiltersBtn.addEventListener('click', function () {
            setBomFilterVisible(!appState.bomFilterVisible);
        });
    }
    const bomClearFiltersBtn = document.getElementById('bomClearFiltersBtn');
    if (bomClearFiltersBtn) {
        bomClearFiltersBtn.addEventListener('click', function () {
            clearBomFilters();
        });
    }
    // Save/Commit button
    const saveBtn = document.getElementById('saveBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Save button clicked');
            showCommitModal();
        });
        console.log('Save button listener attached');
    } else {
        console.error('Save button not found!');
    }
    
    // Search
    document.getElementById('searchBtn').addEventListener('click', performSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
    
    // Item Details toggle
    const itemDetailsToggle = document.getElementById('itemDetailsToggle');
    const itemDetailsPane = document.getElementById('itemDetailsPane');
    if (itemDetailsToggle && itemDetailsPane) {
        itemDetailsToggle.addEventListener('change', (e) => {
            appState.itemDetailsVisible = e.target.checked;
            if (!appState.itemDetailsVisible) {
                appState.selectedItemForDetails = null;
            }
            itemDetailsPane.classList.toggle('visible', appState.itemDetailsVisible);
            itemDetailsPane.setAttribute('aria-hidden', !appState.itemDetailsVisible);
            renderItemDetailsPane();
            updateDetailsSelectionUI();
        });
    }

    // BOM depth slider
    document.getElementById('bomDepth').addEventListener('input', (e) => {
        document.getElementById('depthValue').textContent = e.target.value;
        renderBomTable();
    });
    
    // Modal close buttons
    document.getElementById('closeCreateModal').addEventListener('click', () => {
        document.getElementById('createItemModal').style.display = 'none';
    });
    document.getElementById('cancelCreate').addEventListener('click', () => {
        document.getElementById('createItemModal').style.display = 'none';
    });
    document.getElementById('cancelCommit').addEventListener('click', () => {
        document.getElementById('commitModal').style.display = 'none';
    });
    
    // Create item form
    document.getElementById('createItemForm').addEventListener('submit', handleCreateItem);
    
    // Commit button
    document.getElementById('commitBtn').addEventListener('click', handleCommit);
    
    // Undo/Redo keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        if (e.key === 'z') {
            e.preventDefault();
            if (e.shiftKey) {
                performRedo();
            } else {
                performUndo();
            }
        }
        if (e.key === 'y') {
            e.preventDefault();
            performRedo();
        }
    });
}

// Apply BOM column filters (returns true if item passes all non-empty filters)
function bomItemMatchesFilters(item) {
    const f = appState.bomColumnFilters;
    if (!f) return true;
    function match(key, value) {
        const filterVal = (f[key] || '').trim().toLowerCase();
        if (!filterVal) return true;
        if (value == null) return false;
        const str = String(value).toLowerCase();
        return str.indexOf(filterVal) !== -1;
    }
    return match('hierarchyNum', item.hierarchyNum) &&
        match('descriptor', item.descriptor) &&
        match('urn', item.urn) &&
        match('dmsId', item.dmsId) &&
        match('uom', item.uom) &&
        match('quantity', item.quantity) &&
        match('partCost', item.partCost != null ? item.partCost.toFixed(2) : '') &&
        match('factoryCost', item.factoryCost != null ? item.factoryCost.toFixed(2) : '') &&
        match('classification', item.classification);
}

// Render BOM Table
function renderBomTable() {
    updateTableHeader();
    
    const tbody = document.getElementById('bomTableBody');
    tbody.innerHTML = '';
    
    const depth = parseInt(document.getElementById('bomDepth').value);
    const sortedItems = getHierarchicalItems(appState.bomItems, depth);
    const filteredItems = appState.bomFilterVisible
        ? sortedItems.filter(function (item) { return bomItemMatchesFilters(item); })
        : sortedItems;
    
    filteredItems.forEach(function (item) {
        const row = createBomRow(item);
        tbody.appendChild(row);
    });
    
    updateBomViewingStatus(filteredItems.length, sortedItems.length);
    
    // Set up event delegation for quantity inputs (Strategy 1) - MUST be before drop handlers
    const tbodyWithDelegation = setupQuantityEventDelegation(tbody);
    
    // Add drop handler to tbody for adding items at root level
    setupTableDropHandlers(tbodyWithDelegation);
    
    if (appState.templateMode) {
        // After rendering rows, add placeholder rows for unfilled template items
        setTimeout(() => {
            addUnfilledTemplateRows();
        }, 10);
    } else {
        // Remove template overlay when template mode is off
        removeTemplateOverlay();
    }
}

// Remove template overlay
function removeTemplateOverlay() {
    const overlay = document.querySelector('.template-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// Update table header to show/hide template classification column
function updateTableHeader() {
    const thead = document.querySelector('#bomTable thead tr');
    const existingTemplateCol = thead.querySelector('.col-template-classification');
    let headerChanged = false;

    if (appState.templateMode) {
        // Add template classification column if it doesn't exist
        if (!existingTemplateCol) {
            const templateCol = document.createElement('th');
            templateCol.className = 'col-template-classification';
            templateCol.textContent = 'Template Classification';
            // Insert after hierarchy column
            thead.insertBefore(templateCol, thead.children[1]);
            headerChanged = true;
        }
    } else {
        // Remove template classification column if it exists
        if (existingTemplateCol) {
            existingTemplateCol.remove();
            headerChanged = true;
        }
    }
    // Only rebuild the filter row when the header structure changed (e.g. template mode),
    // so typing in a filter input does not destroy and recreate it (which would lose focus).
    if (appState.bomFilterVisible && headerChanged) syncBomFilterRow();
}

// Map header cell class to bomColumnFilters key (empty = no filter input)
var BOM_FILTER_COLUMN_KEYS = {
    'col-hierarchy-num': 'hierarchyNum',
    'col-template-classification': 'classification',
    'col-descriptor': 'descriptor',
    'col-urn': 'urn',
    'col-dmsid': 'dmsId',
    'col-uom': 'uom',
    'col-quantity': 'quantity',
    'col-partcost': 'partCost',
    'col-factorycost': 'factoryCost',
    'col-classification': 'classification'
};

function syncBomFilterRow() {
    const table = document.getElementById('bomTable');
    const headerRow = table.querySelector('thead tr');
    const filterRow = document.getElementById('bomFilterRow');
    if (!headerRow || !filterRow) return;

    filterRow.innerHTML = '';
    const filters = appState.bomColumnFilters || {};

    for (let i = 0; i < headerRow.children.length; i++) {
        const th = headerRow.children[i];
        let filterKey = '';
        for (const cls of th.classList) {
            if (BOM_FILTER_COLUMN_KEYS[cls]) {
                filterKey = BOM_FILTER_COLUMN_KEYS[cls];
                break;
            }
        }
        const td = document.createElement('td');
        td.className = 'bom-filter-cell';
        if (filterKey) {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'bom-column-filter-input';
            input.placeholder = 'Filter...';
            input.setAttribute('data-column', filterKey);
            input.value = filters[filterKey] || '';
            input.addEventListener('input', function () {
                appState.bomColumnFilters[filterKey] = input.value;
                renderBomTable();
            });
            td.appendChild(input);
        }
        filterRow.appendChild(td);
    }

    if (appState.bomFilterVisible) {
        filterRow.style.display = '';
        filterRow.setAttribute('aria-hidden', 'false');
    } else {
        filterRow.style.display = 'none';
        filterRow.setAttribute('aria-hidden', 'true');
    }
}

function updateBomViewingStatus(shown, total) {
    const el = document.getElementById('bomViewingStatus');
    if (!el) return;
    if (!appState.bomFilterVisible) {
        el.textContent = '';
        return;
    }
    el.textContent = 'Viewing ' + shown + ' of ' + total + ' items on the BOM';
}

function setBomFilterVisible(visible) {
    appState.bomFilterVisible = !!visible;
    const clearBtn = document.getElementById('bomClearFiltersBtn');
    if (clearBtn) clearBtn.style.display = appState.bomFilterVisible ? '' : 'none';
    syncBomFilterRow();
    renderBomTable();
}

function clearBomFilters() {
    const keys = Object.keys(appState.bomColumnFilters || {});
    keys.forEach(function (k) { appState.bomColumnFilters[k] = ''; });
    syncBomFilterRow();
    renderBomTable();
}

// Setup event delegation for quantity inputs (Strategy 1: Event Delegation)
function setupQuantityEventDelegation(tbody) {
    // Remove existing listeners to avoid duplicates
    const oldTbody = tbody;
    const newTbody = oldTbody.cloneNode(true);
    oldTbody.parentNode.replaceChild(newTbody, oldTbody);
    
    // Use event delegation - listen on tbody for all input events
    newTbody.addEventListener('input', (e) => {
        // Only handle quantity inputs
        if (e.target.classList.contains('quantity-input')) {
            e.stopPropagation();
            console.log('DELEGATED INPUT EVENT FIRED - value:', e.target.value);
            
            // Get item ID from the row
            const row = e.target.closest('tr');
            if (!row) return;
            
            const itemId = row.dataset.itemId;
            if (!itemId) {
                console.error('No itemId found on row');
                return;
            }
            
            // Get the current item from BOM
            const currentItem = appState.bomItems.find(i => i.id === itemId);
            if (!currentItem) {
                console.error('Item not found in BOM:', itemId);
                return;
            }
            
            const inputValue = e.target.value.trim();
            const itemUom = currentItem.uom || 'EACH';
            
            // Validate quantity based on UOM
            const validation = validateQuantityByUOM(inputValue, itemUom);
            
            if (!validation.valid) {
                // Show error state
                e.target.classList.add('quantity-invalid');
                e.target.title = validation.error;
                return;
            }
            
            // Remove error state if valid
            e.target.classList.remove('quantity-invalid');
            e.target.title = '';
            
            const newQty = validation.value;
            
            // Get baseline quantity
            const trackedChange = appState.changes.quantityChanged.find(c => c.id === itemId);
            const oldQty = trackedChange ? trackedChange.oldQuantity : currentItem.quantity;
            
            if (Math.abs(oldQty - newQty) < 0.001) {
                return;
            }
            
            pushUndo();
            // Update the item quantity
            currentItem.quantity = newQty;
            console.log('Updated BOM item quantity from', oldQty, 'to', newQty);
            
            // Track the change
            trackQuantityChange(currentItem.id, oldQty, newQty);
            
            // Add highlight class
            e.target.classList.add('quantity-changed');
            e.target.setAttribute('data-changed', 'true');
            
            // Update costs
            updateCosts();
        }
    });
    
    newTbody.addEventListener('change', (e) => {
        // Only handle quantity inputs
        if (e.target.classList.contains('quantity-input')) {
            e.stopPropagation();
            console.log('DELEGATED CHANGE EVENT FIRED - value:', e.target.value);
            
            // Get item ID from the row
            const row = e.target.closest('tr');
            if (!row) return;
            
            const itemId = row.dataset.itemId;
            if (!itemId) return;
            
            // Get the current item from BOM
            const currentItem = appState.bomItems.find(i => i.id === itemId);
            if (!currentItem) return;
            
            const inputValue = e.target.value.trim();
            const itemUom = currentItem.uom || 'EACH';
            
            // Validate quantity based on UOM
            const validation = validateQuantityByUOM(inputValue, itemUom);
            
            if (!validation.valid) {
                // Reset to last valid value
                const trackedChange = appState.changes.quantityChanged.find(c => c.id === itemId);
                const resetQty = trackedChange ? trackedChange.oldQuantity : currentItem.quantity;
                e.target.value = resetQty;
                currentItem.quantity = resetQty;
                e.target.classList.remove('quantity-invalid');
                e.target.title = '';
                updateCosts();
                return;
            }
            
            // Remove error state if valid
            e.target.classList.remove('quantity-invalid');
            e.target.title = '';
            
            const newQty = validation.value;
            
            // Get baseline quantity
            const trackedChange = appState.changes.quantityChanged.find(c => c.id === itemId);
            const oldQty = trackedChange ? trackedChange.oldQuantity : currentItem.quantity;
            
            if (Math.abs(oldQty - newQty) >= 0.001) {
                pushUndo();
            }
            // Update the item quantity
            currentItem.quantity = newQty;
            
            // Track the change
            trackQuantityChange(currentItem.id, oldQty, newQty);
            
            // Add highlight class
            e.target.classList.add('quantity-changed');
            
            // Update costs
            updateCosts();
            
            // Re-render to update visual state
            renderBomTable();
        }
    });
    
    // Add event delegation for action buttons (delete, swap, cancel swap)
    newTbody.addEventListener('click', (e) => {
        // Check if clicking on Cancel Swap (must be before swap so we don't initiate swap)
        if (e.target.classList.contains('cancel-swap-btn-row') || e.target.closest('.cancel-swap-btn-row')) {
            e.preventDefault();
            e.stopPropagation();
            cancelSwap();
            return;
        }
        // Check if clicking on a delete button
        if (e.target.classList.contains('delete-btn') || e.target.closest('.delete-btn')) {
            e.preventDefault();
            e.stopPropagation();
            
            const deleteBtn = e.target.classList.contains('delete-btn') ? e.target : e.target.closest('.delete-btn');
            console.log('DELEGATED DELETE BUTTON CLICKED');
            
            // Get item ID from the row
            const row = deleteBtn.closest('tr');
            if (!row) {
                console.error('No row found for delete button');
                return;
            }
            
            const itemId = row.dataset.itemId;
            if (!itemId) {
                console.error('No itemId found on row');
                return;
            }
            
            console.log('Deleting item:', itemId);
            deleteItem(itemId);
        }
        
        // Check if clicking on a swap button
        if (e.target.classList.contains('swap-btn') || e.target.closest('.swap-btn')) {
            e.preventDefault();
            e.stopPropagation();
            
            const swapBtn = e.target.classList.contains('swap-btn') ? e.target : e.target.closest('.swap-btn');
            console.log('DELEGATED SWAP BUTTON CLICKED');
            
            // Get item ID from the row
            const row = swapBtn.closest('tr');
            if (!row) {
                console.error('No row found for swap button');
                return;
            }
            
            const itemId = row.dataset.itemId;
            if (!itemId) {
                console.error('No itemId found on row');
                return;
            }
            
            console.log('Initiating swap for item:', itemId);
            initiateSwap(itemId);
        }
        
        // Item Details: click on row (not button/input) selects item for details pane
        if (appState.itemDetailsVisible) {
            const isButton = e.target.closest('button') || e.target.closest('.action-btn');
            const isInput = e.target.tagName === 'INPUT' || e.target.closest('input');
            if (!isButton && !isInput) {
                const row = e.target.closest('tr.bom-item-row');
                if (row && row.dataset.itemId) {
                    const item = appState.bomItems.find(i => i.id === row.dataset.itemId);
                    if (item) {
                        appState.selectedItemForDetails = item;
                        renderItemDetailsPane();
                        updateDetailsSelectionUI();
                    }
                }
            }
        }
    });
    
    return newTbody;
}

// Setup drop handlers for table body (Strategy 3: Event Delegation)
function setupTableDropHandlers(tbody) {
    // Strategy 3: Use event delegation for ALL drag-and-drop events on tbody
    
    // Dragstart delegation - handle BOM row drags
    tbody.addEventListener('dragstart', (e) => {
        // Only handle if dragging a BOM row (not search items or inputs/buttons)
        const row = e.target.closest('tr.bom-item-row');
        if (!row) {
            return; // Not a BOM row, ignore
        }
        
        // Don't start drag if clicking on input or button
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
            e.preventDefault();
            return;
        }
        
        const itemId = row.dataset.itemId;
        if (!itemId) {
            console.error('[DELEGATED DRAGSTART] No itemId found on row');
            return;
        }
        
        const item = appState.bomItems.find(i => i.id === itemId);
        if (!item) {
            console.error('[DELEGATED DRAGSTART] Item not found:', itemId);
            return;
        }
        
        console.log('[DELEGATED DRAGSTART] BOM item:', itemId, item.descriptor);
        
        e.dataTransfer.setData('text/plain', itemId);
        e.dataTransfer.effectAllowed = 'move';
        row.classList.add('dragging');
        
        // Store global drag state (Strategy 1 & 2)
        appState.dragState.isDragging = true;
        appState.dragState.source = 'bom';
        appState.dragState.draggedId = itemId;
        appState.dragState.draggedItem = item;
        
        e.dataTransfer.setData('drag-source', 'bom');
    });
    
    // Dragend delegation
    tbody.addEventListener('dragend', (e) => {
        const row = e.target.closest('tr.bom-item-row');
        if (row) {
            console.log('[DELEGATED DRAGEND] BOM item');
            row.classList.remove('dragging');
        }
        
        // Clear global drag state (Strategy 1 & 2)
        appState.dragState.isDragging = false;
        appState.dragState.source = null;
        appState.dragState.draggedId = null;
        appState.dragState.draggedItem = null;
        
        // Remove all drag indicators
        document.querySelectorAll('.drag-indicator-line, .drag-tooltip').forEach(el => {
            el.remove();
        });
        document.querySelectorAll('.bom-item-row').forEach(r => {
            r.classList.remove('drag-over', 'drag-over-child', 'drag-over-sibling', 'drag-over-insert-above', 'drag-over-insert-below', 'drag-from-search', 'drag-from-bom');
        });
    });
    
    // Dragover delegation - handle visual feedback on rows
    tbody.addEventListener('dragover', (e) => {
        // Strategy 1: Always prevent default to allow drops - CRITICAL for drop to work
        e.preventDefault();
        e.stopPropagation(); // Move stopPropagation here to prevent bubbling issues
        
        // Check if over a BOM row
        const row = e.target.closest('tr.bom-item-row');
        if (!row) {
            // Not over a row, but still allow drop on tbody
            // For search items, use 'copy' effect; for BOM items, use 'move'
            const dragSource = appState.dragState.source || 'search';
            e.dataTransfer.dropEffect = dragSource === 'search' ? 'copy' : 'move';
            console.log('[DELEGATED DRAGOVER] Over tbody (not a row), dropEffect:', e.dataTransfer.dropEffect);
            return;
        }
        
        // Strategy 1: Check drag state and log
        const dragState = {
            isDragging: appState.dragState.isDragging,
            source: appState.dragState.source,
            draggedId: appState.dragState.draggedId
        };
        
        // Use global drag state (Strategy 1 & 2)
        if (!appState.dragState.isDragging) {
            console.warn('[DELEGATED DRAGOVER] Drag state says not dragging, but dragover fired');
            // Still allow drop even if state is wrong - might be a timing issue
            const dragSource = appState.dragState.source || 'search';
            e.dataTransfer.dropEffect = dragSource === 'search' ? 'copy' : 'move';
            return;
        }
        
        const dragSource = appState.dragState.source;
        const itemId = row.dataset.itemId;
        if (!itemId) {
            console.warn('[DELEGATED DRAGOVER] No itemId on row');
            e.dataTransfer.dropEffect = dragSource === 'search' ? 'copy' : 'move';
            return;
        }
        
        // Set drop effect based on source
        e.dataTransfer.dropEffect = dragSource === 'search' ? 'copy' : 'move';
        
        // Only log occasionally to reduce spam (every 10th event)
        if (Math.random() < 0.1) {
            console.log('[DELEGATED DRAGOVER] Processing dragover on row:', itemId, 'dropEffect:', e.dataTransfer.dropEffect);
        }
        
        // Get the row's bounding rect and mouse position relative to row
        const rect = row.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const rowHeight = rect.height;
        
        // Determine zone: top 30% = insert above, middle 40% = add as child, bottom 30% = insert below
        const zoneTop = rowHeight * 0.3;
        const zoneBottom = rowHeight * 0.7;
        
        // Remove previous indicators (Strategy 1 - ensure clean state)
        row.classList.remove('drag-over', 'drag-over-child', 'drag-over-sibling', 'drag-over-insert-above', 'drag-over-insert-below', 'drag-from-search', 'drag-from-bom');
        const existingIndicator = row.querySelector('.drag-indicator-line');
        const existingTooltip = row.querySelector('.drag-tooltip');
        if (existingIndicator) existingIndicator.remove();
        if (existingTooltip) existingTooltip.remove();
        
        // Add source class for color coding (Strategy 1 - simplified)
        if (dragSource === 'search') {
            row.classList.add('drag-from-search');
        } else {
            row.classList.add('drag-from-bom');
        }
        
        let dropZone = '';
        let tooltipText = '';
        let indicatorClass = '';
        
        if (y < zoneTop) {
            // Top zone: Insert above (sibling)
            dropZone = 'insert-above';
            tooltipText = dragSource === 'search' ? 'Add as Sibling Above' : 'Move to Position Above';
            indicatorClass = 'drag-over-insert-above';
            row.classList.add('drag-over', 'drag-over-sibling', indicatorClass);
            
            // Add horizontal line indicator at top
            const indicator = document.createElement('div');
            indicator.className = 'drag-indicator-line drag-insert-above';
            indicator.style.top = '0px';
            row.appendChild(indicator);
        } else if (y > zoneBottom) {
            // Bottom zone: Insert below (sibling)
            dropZone = 'insert-below';
            tooltipText = dragSource === 'search' ? 'Add as Sibling Below' : 'Move to Position Below';
            indicatorClass = 'drag-over-insert-below';
            row.classList.add('drag-over', 'drag-over-sibling', indicatorClass);
            
            // Add horizontal line indicator at bottom
            const indicator = document.createElement('div');
            indicator.className = 'drag-indicator-line drag-insert-below';
            indicator.style.bottom = '0px';
            row.appendChild(indicator);
        } else {
            // Middle zone: Add as child
            dropZone = 'add-child';
            tooltipText = dragSource === 'search' ? 'Add as Child Component' : 'Move as Child Component';
            indicatorClass = 'drag-over-child';
            row.classList.add('drag-over', 'drag-over-child', indicatorClass);
        }
        
        // Add tooltip
        const tooltip = document.createElement('div');
        tooltip.className = 'drag-tooltip';
        tooltip.textContent = tooltipText;
        tooltip.style.top = `${y}px`;
        row.appendChild(tooltip);
        
        // Store drop zone in data attribute for drop handler (Strategy 2)
        row.dataset.dropZone = dropZone;
        
        // Drop effect already set above based on drag source
    });
    
    // Dragleave delegation
    tbody.addEventListener('dragleave', (e) => {
        const row = e.target.closest('tr.bom-item-row');
        if (!row) return;
        
        // Only remove if actually leaving the row (not just moving to child element)
        if (!row.contains(e.relatedTarget)) {
            row.classList.remove('drag-over', 'drag-over-child', 'drag-over-sibling', 'drag-over-insert-above', 'drag-over-insert-below', 'drag-from-search', 'drag-from-bom');
            const existingIndicator = row.querySelector('.drag-indicator-line');
            const existingTooltip = row.querySelector('.drag-tooltip');
            if (existingIndicator) existingIndicator.remove();
            if (existingTooltip) existingTooltip.remove();
        }
    });
    
    // Drop delegation - handle drops on rows
    tbody.addEventListener('drop', (e) => {
        console.log('[DELEGATED DROP] ========== DROP EVENT FIRED ON TBODY ==========');
        console.log('[DELEGATED DROP] Event details:', {
            target: e.target,
            targetTagName: e.target.tagName,
            targetClassName: e.target.className,
            currentTarget: e.currentTarget,
            dragState: JSON.parse(JSON.stringify(appState.dragState)),
            dataTransferTypes: Array.from(e.dataTransfer.types),
            dataTransferEffectAllowed: e.dataTransfer.effectAllowed,
            dataTransferDropEffect: e.dataTransfer.dropEffect
        });
        
        e.preventDefault();
        e.stopPropagation();
        
        // Check if dropping on a BOM row
        const row = e.target.closest('tr.bom-item-row');
        console.log('[DELEGATED DROP] Closest row:', row);
        if (row) {
            const itemId = row.dataset.itemId;
            if (!itemId) {
                console.error('[DELEGATED DROP] No itemId found on row');
                return;
            }
            
            const item = appState.bomItems.find(i => i.id === itemId);
            if (!item) {
                console.error('[DELEGATED DROP] Item not found:', itemId);
                return;
            }
            
            console.log('[DELEGATED DROP] on row for item:', itemId, item.descriptor);
            
            // Strategy 2: Use global drag state as primary source, dataTransfer as fallback
            const draggedId = appState.dragState.draggedId || e.dataTransfer.getData('text/plain');
            const dropZone = row.dataset.dropZone || 'add-child'; // Default to add-child if not set
            
            console.log('[DELEGATED DROP] draggedId:', draggedId, 'dropZone:', dropZone, 'targetId:', itemId);
            
            // Remove visual indicators
            row.classList.remove('drag-over', 'drag-over-child', 'drag-over-sibling', 'drag-over-insert-above', 'drag-over-insert-below', 'drag-from-search', 'drag-from-bom');
            const existingIndicator = row.querySelector('.drag-indicator-line');
            const existingTooltip = row.querySelector('.drag-tooltip');
            if (existingIndicator) existingIndicator.remove();
            if (existingTooltip) existingTooltip.remove();
            
            // Strategy 2: Validation
            if (!draggedId) {
                console.error('[DELEGATED DROP] No draggedId found');
                return;
            }
            
            if (draggedId === itemId) {
                console.warn('[DELEGATED DROP] Cannot drop item on itself');
                return;
            }
            
            if (!dropZone) {
                console.error('[DELEGATED DROP] No dropZone found');
                return;
            }
            
            console.log('[DELEGATED DROP] Calling handleDrop with:', { draggedId, targetId: itemId, dropZone });
            handleDrop(draggedId, itemId, row, dropZone);
            return;
        }
        
        // Drop on tbody (empty space) - add as root item
        console.log('[DELEGATED DROP] on tbody (empty space)');
        const draggedId = appState.dragState.draggedId || e.dataTransfer.getData('text/plain');
        if (!draggedId) {
            console.error('[DELEGATED DROP] No draggedId found for tbody drop');
            return;
        }
        pushUndo();
        // Check if from search
        const searchItem = appState.searchItems.find(i => i.id === draggedId);
        if (searchItem) {
            // Strategy 2: Use helper function to check deviation
            const deviatedFromTemplate = checkIfDeviatedFromTemplate(searchItem);
            console.log('[TBODY DROP] Search item deviation result:', deviatedFromTemplate);
            
            // Strategy 1: Get max order of root items, add 1
            const rootItems = appState.bomItems.filter(i => !i.parentId);
            const maxRootOrder = rootItems.length > 0 
                ? Math.max(...rootItems.map(r => r.order !== undefined ? r.order : 0))
                : -1;
            
            // Add as root item
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                uom: searchItem.uom || 'EACH',
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: null,
                level: 0,
                order: maxRootOrder + 1, // Strategy 1: Set order
                hasChanged: true,
                deviatedFromTemplate: deviatedFromTemplate // Flag if deviated from template
            };
            appState.bomItems.push(newItem);
            trackItemAdded(newItem);
            markItemChanged(newItem.id);
            updateCosts();
            renderBomTable();
            renderSearchResults();
        } else {
            // Move BOM item to root
            const draggedItem = appState.bomItems.find(i => i.id === draggedId);
            if (draggedItem) {
                const oldParentId = draggedItem.parentId;
                draggedItem.parentId = null;
                draggedItem.level = 0;
                
                // Update all children's levels
                function updateChildLevels(parentId, newLevel) {
                    appState.bomItems.forEach(child => {
                        if (child.parentId === parentId) {
                            child.level = newLevel + 1;
                            updateChildLevels(child.id, child.level);
                        }
                    });
                }
                updateChildLevels(draggedItem.id, draggedItem.level);
                
                if (oldParentId !== null) {
                    trackHierarchyChange(draggedItem.id, oldParentId, null);
                    markItemChanged(draggedItem.id);
                }
                updateCosts();
                renderBomTable();
            }
        }
        
        // Remove any visual indicators
        document.querySelectorAll('.drag-indicator-line, .drag-tooltip').forEach(el => el.remove());
    });
}

// Get hierarchical items (sorted by hierarchy) with hierarchy numbers
function getHierarchicalItems(items, maxDepth) {
    const result = [];
    const rootItems = [];
    
    // Find root items
    items.forEach(item => {
        if (!item.parentId) {
            rootItems.push(item);
        }
    });
    
    // First pass: build tree structure and assign hierarchy numbers
    const itemMap = new Map();
    items.forEach(item => itemMap.set(item.id, item));
    
    // Build parent-child relationships
    const childrenMap = new Map();
    items.forEach(item => {
        if (!childrenMap.has(item.parentId || 'root')) {
            childrenMap.set(item.parentId || 'root', []);
        }
        childrenMap.get(item.parentId || 'root').push(item);
    });
    
    // Strategy 1: Sort siblings by order field before rendering
    childrenMap.forEach((children, parentId) => {
        children.sort((a, b) => {
            // Ensure order is defined (default to 0 if not set)
            const orderA = a.order !== undefined ? a.order : 0;
            const orderB = b.order !== undefined ? b.order : 0;
            return orderA - orderB;
        });
    });
    
    // Recursively add items with hierarchy numbers
    let rootCounter = 0;
    function addItem(item, level, parentPath, childIndex) {
        if (level > maxDepth) return;
        
        // Calculate hierarchy number (e.g., "1", "1.1", "1.2", "2.1", "2.2.1")
        let hierarchyNum;
        if (level === 0) {
            // Root level
            rootCounter++;
            hierarchyNum = `${rootCounter}`;
        } else {
            // Child level - use childIndex passed from parent
            hierarchyNum = parentPath ? `${parentPath}.${childIndex}` : `${childIndex}`;
        }
        
        item.hierarchyNum = hierarchyNum;
        result.push(item);
        
        // Get children and add them (already sorted by order)
        const children = childrenMap.get(item.id) || [];
        children.forEach((child, index) => {
            addItem(child, level + 1, hierarchyNum, index + 1);
        });
    }
    
    // Add root items (already sorted by order)
    const rootChildren = childrenMap.get('root') || [];
    rootChildren.forEach((root, index) => {
        addItem(root, 0, '', index + 1);
    });
    return result;
}

// Create BOM Table Row
function createBomRow(item) {
    const row = document.createElement('tr');
    row.className = 'bom-item-row';
    row.dataset.itemId = item.id; // Critical: Store item ID on row for event delegation
    row.draggable = true;
    
    if (item.hasChanged) {
        row.classList.add('item-changed');
    }
    
    if (appState.swapMode && appState.swapItemId === item.id) {
        row.classList.add('item-swapping');
    }
    
    // Add visual indicator for items deviated from template
    // Strategy 1: Add debug logging
    console.log('[CREATE ROW] Checking deviation for item:', item.id, item.descriptor, 'deviatedFromTemplate:', item.deviatedFromTemplate);
    if (item.deviatedFromTemplate) {
        console.log('[CREATE ROW] Item IS deviated from template - adding item-deviated class');
        row.classList.add('item-deviated');
    } else {
        console.log('[CREATE ROW] Item is NOT deviated (or flag not set)');
    }
    if (appState.itemDetailsVisible && appState.selectedItemForDetails && appState.selectedItemForDetails.id === item.id) {
        row.classList.add('selected-details');
    }
    
    // Hierarchy number (1, 1.1, 1.2, etc.) with overlay actions (Swap/Cancel Swap/Delete)
    const hierarchyNumCell = document.createElement('td');
    hierarchyNumCell.className = 'col-hierarchy-num';
    const hierarchyNumSpan = document.createElement('span');
    hierarchyNumSpan.className = 'hierarchy-num-text';
    hierarchyNumSpan.textContent = item.hierarchyNum || '';
    hierarchyNumCell.appendChild(hierarchyNumSpan);
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'item-actions item-actions-overlay';
    const isThisRowInSwap = appState.swapMode && appState.swapItemId === item.id;
    if (isThisRowInSwap) {
        const cancelSwapBtn = document.createElement('button');
        cancelSwapBtn.className = 'action-btn cancel-swap-btn-row';
        cancelSwapBtn.textContent = 'Cancel Swap';
        cancelSwapBtn.draggable = false;
        cancelSwapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            cancelSwap();
        });
        actionsDiv.appendChild(cancelSwapBtn);
    } else if (item.parentId !== null && item.level > 0) {
        const swapBtn = document.createElement('button');
        swapBtn.className = 'action-btn swap-btn';
        swapBtn.textContent = 'Swap';
        swapBtn.draggable = false;
        swapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            initiateSwap(item.id);
        });
        actionsDiv.appendChild(swapBtn);
    }
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'action-btn delete-btn';
    deleteBtn.innerHTML = '🗑️';
    deleteBtn.title = 'Delete';
    deleteBtn.draggable = false;
    deleteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteItem(item.id);
    });
    deleteBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    actionsDiv.appendChild(deleteBtn);
    hierarchyNumCell.appendChild(actionsDiv);
    row.appendChild(hierarchyNumCell);
    
    // Template classification column (only in template mode)
    if (appState.templateMode) {
        const templateColCell = document.createElement('td');
        templateColCell.className = 'col-template-classification';
        
        // Find matching template item by classification
        const matchingTemplateItem = appState.templateBom.find(templateItem => 
            templateItem.classification === item.classification
        );
        
        if (matchingTemplateItem) {
            // Check if ANY BOM item with this classification exists (not just this one)
            const hasMatchingBomItem = appState.bomItems.some(bomItem => 
                bomItem.classification === matchingTemplateItem.classification
            );
            
            if (hasMatchingBomItem) {
                // Filled - show template info
                templateColCell.classList.add('template-filled');
                const templateDiv = document.createElement('div');
                templateDiv.className = 'template-cell-content';
                
                const classificationDiv = document.createElement('div');
                classificationDiv.className = 'template-classification-text';
                classificationDiv.textContent = matchingTemplateItem.classification;
                templateDiv.appendChild(classificationDiv);
                
                const descriptorDiv = document.createElement('div');
                descriptorDiv.className = 'template-descriptor-text';
                descriptorDiv.textContent = matchingTemplateItem.descriptor;
                templateDiv.appendChild(descriptorDiv);
                
                templateColCell.appendChild(templateDiv);
            } else {
                // Not filled - will be shown as placeholder row
                templateColCell.classList.add('template-unfilled');
                templateColCell.textContent = '';
            }
        } else {
            // No matching template item for this classification
            templateColCell.classList.add('template-unfilled');
            templateColCell.textContent = '';
        }
        
        row.appendChild(templateColCell);
    }
    
    // Hierarchy indicator (visual tree)
    const hierarchyCell = document.createElement('td');
    hierarchyCell.className = 'col-hierarchy';
    const indent = document.createElement('span');
    indent.className = 'hierarchy-indent';
    indent.style.width = `${item.level * 20}px`;
    indent.textContent = item.level > 0 ? '└' : '';
    hierarchyCell.appendChild(indent);
    row.appendChild(hierarchyCell);
    
    // Descriptor
    const descriptorCell = document.createElement('td');
    descriptorCell.className = 'col-descriptor';
    descriptorCell.textContent = item.descriptor;
    row.appendChild(descriptorCell);
    
    // URN
    const urnCell = document.createElement('td');
    urnCell.className = 'col-urn';
    urnCell.textContent = item.urn.length > 30 ? item.urn.substring(0, 30) + '...' : item.urn;
    urnCell.title = item.urn;
    row.appendChild(urnCell);
    
    // DMS ID
    const dmsCell = document.createElement('td');
    dmsCell.className = 'col-dmsid';
    dmsCell.textContent = item.dmsId;
    row.appendChild(dmsCell);
    
    // UOM
    const uomCell = document.createElement('td');
    uomCell.className = 'col-uom';
    uomCell.textContent = item.uom || 'EACH';
    row.appendChild(uomCell);
    
    // Quantity
    const qtyCell = document.createElement('td');
    qtyCell.className = 'col-quantity';
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.className = 'quantity-input';
    qtyInput.value = item.quantity;
    qtyInput.min = '0';
    
    // Set step based on UOM
    const itemUom = item.uom || 'EACH';
    if (requiresIntegerQuantity(itemUom)) {
        qtyInput.step = '1';
    } else {
        qtyInput.step = '0.01';
    }
    qtyInput.setAttribute('data-uom', itemUom);
    qtyInput.draggable = false; // Prevent input from blocking row drag
    
    // Get the original quantity - check if there's a tracked change, otherwise use current
    const quantityChange = appState.changes.quantityChanged.find(c => c.id === item.id);
    const originalQty = quantityChange ? quantityChange.oldQuantity : item.quantity;
    
    // Check if quantity has changed from original
    if (quantityChange) {
        qtyInput.classList.add('quantity-changed');
    }
    
    // Store the baseline quantity - use original if tracked, otherwise use current item quantity
    // This ensures we always compare against the true original value
    let baselineQty = quantityChange ? quantityChange.oldQuantity : item.quantity;
    
    qtyInput.addEventListener('focus', () => {
        // When user focuses, if there's no tracked change, use current value as baseline
        // Otherwise, keep the original baseline
        if (!quantityChange) {
            baselineQty = item.quantity;
        }
    });
    
    // Verify the item exists in the main BOM (not just template)
    const itemInBom = appState.bomItems.find(i => i.id === item.id);
    if (!itemInBom) {
        console.warn('WARNING: Item', item.id, item.descriptor, 'not found in main BOM! Skipping event listeners.');
        // Don't attach listeners to template-only items
        qtyCell.appendChild(qtyInput);
        row.appendChild(qtyCell);
        return row; // Return early - this is likely a template placeholder
    }
    
    // Test that listener is attached
    console.log('Setting up quantity input for item:', item.id, 'initial value:', item.quantity, 'CONFIRMED IN BOM');
    
    // Handle input events (fires while typing) - don't re-render table here!
    qtyInput.addEventListener('input', (e) => {
        e.stopPropagation(); // Prevent row drag from interfering
        console.log('QUANTITY INPUT EVENT FIRED - item:', item.id, 'value:', e.target.value);
        
        // Get the current item from the actual BOM (not template)
        const currentItem = appState.bomItems.find(i => i.id === item.id);
        if (!currentItem) {
            console.error('Item not found in BOM:', item.id);
            return;
        }
        
        const inputValue = e.target.value.trim();
        const newQty = inputValue === '' ? 0 : parseFloat(inputValue);
        
        console.log('Parsed quantity:', newQty, 'isNaN:', isNaN(newQty), 'current item qty:', currentItem.quantity);
        
        // Only process if it's a valid number
        if (isNaN(newQty)) {
            console.log('Skipping - not a valid number');
            return;
        }
        
        // Get the baseline quantity - use original from tracked change or current baseline
        const trackedChange = appState.changes.quantityChanged.find(c => c.id === item.id);
        const oldQty = trackedChange ? trackedChange.oldQuantity : (baselineQty || currentItem.quantity);
        
        console.log('Baseline quantity:', oldQty, 'New quantity:', newQty);
        
        // Only update if different (with small epsilon for floating point)
        if (Math.abs(oldQty - newQty) < 0.001) {
            console.log('Quantities are the same, skipping update');
            return;
        }
        
        // Update the item quantity immediately in the BOM
        const previousQty = currentItem.quantity;
        currentItem.quantity = newQty;
        console.log('Updated BOM item quantity from', previousQty, 'to', currentItem.quantity);
        
        // Track the change (comparing to baseline, not current)
        trackQuantityChange(currentItem.id, oldQty, newQty);
        console.log('Tracked quantity change');
        
        // Add highlight class - force it
        qtyInput.classList.add('quantity-changed');
        qtyInput.setAttribute('data-changed', 'true');
        console.log('Added quantity-changed class, classes:', qtyInput.className);
        
        // Update costs immediately (but don't re-render table - that would destroy the input!)
        console.log('Calling updateCosts()');
        updateCosts();
        
        console.log('Quantity input change complete:', currentItem.descriptor, 'from', oldQty, 'to', newQty);
    });
    
    // Handle change events (fires when input loses focus or Enter is pressed)
    qtyInput.addEventListener('change', (e) => {
        e.stopPropagation();
        console.log('QUANTITY CHANGE EVENT FIRED - item:', item.id, 'value:', e.target.value);
        
        // Get the current item from the actual BOM
        const currentItem = appState.bomItems.find(i => i.id === item.id);
        if (!currentItem) {
            console.error('Item not found in BOM:', item.id);
            return;
        }
        
        const inputValue = e.target.value.trim();
        const newQty = inputValue === '' ? 0 : parseFloat(inputValue);
        
        if (isNaN(newQty)) {
            // Reset to baseline if invalid
            const trackedChange = appState.changes.quantityChanged.find(c => c.id === item.id);
            const resetQty = trackedChange ? trackedChange.oldQuantity : baselineQty;
            qtyInput.value = resetQty;
            currentItem.quantity = resetQty;
            updateCosts();
            return;
        }
        
        // Get the baseline quantity
        const trackedChange = appState.changes.quantityChanged.find(c => c.id === item.id);
        const oldQty = trackedChange ? trackedChange.oldQuantity : baselineQty;
        
        // Update the item quantity
        currentItem.quantity = newQty;
        
        // Track the change
        trackQuantityChange(currentItem.id, oldQty, newQty);
        
        // Add highlight class
        qtyInput.classList.add('quantity-changed');
        
        // Update costs
        updateCosts();
        
        // Update baseline for next edit session
        baselineQty = newQty;
        
        // Now it's safe to re-render since user is done editing
        console.log('Re-rendering table after quantity change');
        renderBomTable();
    });
    
    // Test that listeners are attached
    console.log('Quantity input listeners attached for item:', item.id, 'input value:', qtyInput.value);
    
    qtyCell.appendChild(qtyInput);
    row.appendChild(qtyCell);
    
    // Part Cost
    const partCostCell = document.createElement('td');
    partCostCell.className = 'col-partcost';
    partCostCell.textContent = `$${item.partCost.toFixed(2)}`;
    row.appendChild(partCostCell);
    
    // Factory Cost
    const factoryCostCell = document.createElement('td');
    factoryCostCell.className = 'col-factorycost';
    factoryCostCell.textContent = `$${item.factoryCost.toFixed(2)}`;
    row.appendChild(factoryCostCell);
    
    // Classification
    const classCell = document.createElement('td');
    classCell.className = 'col-classification';
    classCell.textContent = item.classification;
    row.appendChild(classCell);
    
    // Strategy 3: Make row draggable, but handlers will be delegated to tbody
    row.draggable = true;
    row.dataset.itemId = item.id; // Ensure itemId is set for delegation
    
    return row;
}

// Strategy 2: Helper function to check if item deviates from template
function checkIfDeviatedFromTemplate(searchItem) {
    // If template mode is off, no deviation check needed
    if (!appState.templateMode) {
        console.log('[DEVIATION CHECK] Template mode off, no deviation check');
        return false;
    }
    
    console.log('[DEVIATION CHECK] Checking item:', searchItem.descriptor, 'Classification:', searchItem.classification);
    
    // Check if there's a template bucket with this classification
    const matchingTemplateItem = appState.templateBom.find(templateItem => 
        templateItem.classification === searchItem.classification
    );
    
    if (!matchingTemplateItem) {
        console.log('[DEVIATION CHECK] Classification not found in template - DEVIATED');
        return true; // Classification not in template - deviated
    }
    
    // Check if this classification is already filled in the BOM
    const classificationFilled = appState.bomItems.some(bomItem => 
        bomItem.classification === searchItem.classification
    );
    
    if (classificationFilled) {
        console.log('[DEVIATION CHECK] Classification already filled in BOM - DEVIATED (additional item)');
        return true; // Classification already filled - this is an additional item, deviated
    } else {
        console.log('[DEVIATION CHECK] Classification matches unfilled template bucket - NOT DEVIATED');
        return false; // Matches unfilled template bucket - not deviated
    }
}

// Handle Drop (Drag and Drop)
function handleDrop(draggedId, targetId, targetRow, dropZone = 'add-child') {
    console.log('[HANDLE DROP] called:', { draggedId, targetId, dropZone });
    pushUndo();
    
    // Check if dragging from search results first
    const searchItem = appState.searchItems.find(i => i.id === draggedId);
    if (searchItem) {
        const targetItem = appState.bomItems.find(i => i.id === targetId);
        if (!targetItem) {
            console.error('Target item not found:', targetId);
            return;
        }
        
        // Strategy 2: Use helper function to check deviation
        const deviatedFromTemplate = checkIfDeviatedFromTemplate(searchItem);
        console.log('[HANDLE DROP] Search item deviation result:', deviatedFromTemplate);
        
        if (dropZone === 'add-child') {
            // Add search item as child of target
            // Strategy 1: Get max order of target's children, add 1
            const targetChildren = appState.bomItems.filter(i => i.parentId === targetItem.id);
            const maxChildOrder = targetChildren.length > 0 
                ? Math.max(...targetChildren.map(c => c.order !== undefined ? c.order : 0))
                : -1;
            
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                uom: searchItem.uom || 'EACH',
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: targetItem.id,
                level: targetItem.level + 1,
                order: maxChildOrder + 1, // Strategy 1: Set order
                hasChanged: true,
                deviatedFromTemplate: deviatedFromTemplate // Flag if deviated from template
            };
            appState.bomItems.push(newItem);
            trackItemAdded(newItem);
            markItemChanged(newItem.id);
            updateCosts();
            renderBomTable();
            renderSearchResults();
            return;
        } else if (dropZone === 'insert-above' || dropZone === 'insert-below') {
            // Add search item as sibling (at same level as target)
            // Strategy 1: Calculate order based on insert position
            const siblings = appState.bomItems.filter(i => 
                i.parentId === targetItem.parentId && i.id !== targetId
            );
            const targetOrder = targetItem.order !== undefined ? targetItem.order : 0;
            
            let newOrder;
            if (dropZone === 'insert-above') {
                // Insert above: set order to target.order - 0.5
                newOrder = targetOrder - 0.5;
            } else {
                // Insert below: set order to target.order + 0.5
                newOrder = targetOrder + 0.5;
            }
            
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                uom: searchItem.uom || 'EACH',
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: targetItem.parentId, // Same parent as target
                level: targetItem.level,
                order: newOrder, // Strategy 1: Set order for sibling positioning
                hasChanged: true,
                deviatedFromTemplate: deviatedFromTemplate // Flag if deviated from template
            };
            appState.bomItems.push(newItem);
            trackItemAdded(newItem);
            markItemChanged(newItem.id);
            updateCosts();
            renderBomTable();
            renderSearchResults();
            return;
        }
    }
    
    // Move BOM item (rearranging existing item)
    const draggedItem = appState.bomItems.find(i => i.id === draggedId);
    const targetItem = appState.bomItems.find(i => i.id === targetId);
    
    if (!draggedItem || !targetItem || draggedId === targetId) {
        console.log('Invalid drop:', { draggedItem: !!draggedItem, targetItem: !!targetItem, sameItem: draggedId === targetId });
        return;
    }
    
    console.log('Moving BOM item:', draggedItem.descriptor, 'to', dropZone, 'of', targetItem.descriptor);
    
    // Prevent moving item to be its own child
    function isDescendant(itemId, potentialAncestorId) {
        const item = appState.bomItems.find(i => i.id === itemId);
        if (!item || !item.parentId) return false;
        if (item.parentId === potentialAncestorId) return true;
        return isDescendant(item.parentId, potentialAncestorId);
    }
    
    if (isDescendant(targetId, draggedId)) {
        return; // Can't move parent to be child of its descendant
    }
    
    // Move within BOM based on drop zone
    const oldParentId = draggedItem.parentId;
    
    if (dropZone === 'add-child') {
        // Add as child of target
        draggedItem.parentId = targetItem.id;
        draggedItem.level = targetItem.level + 1;
        
        // Strategy 1: Set order to be after all existing children
        const targetChildren = appState.bomItems.filter(i => 
            i.parentId === targetItem.id && i.id !== draggedItem.id
        );
        const maxChildOrder = targetChildren.length > 0 
            ? Math.max(...targetChildren.map(c => c.order !== undefined ? c.order : 0))
            : -1;
        draggedItem.order = maxChildOrder + 1;
    } else if (dropZone === 'insert-above' || dropZone === 'insert-below') {
        // Insert as sibling (same level as target)
        draggedItem.parentId = targetItem.parentId;
        draggedItem.level = targetItem.level;
        
        // Strategy 1: Calculate order based on insert position
        const targetOrder = targetItem.order !== undefined ? targetItem.order : 0;
        
        if (dropZone === 'insert-above') {
            // Insert above: set order to target.order - 0.5
            draggedItem.order = targetOrder - 0.5;
        } else {
            // Insert below: set order to target.order + 0.5
            draggedItem.order = targetOrder + 0.5;
        }
    } else {
        // Default to add as child
        draggedItem.parentId = targetItem.id;
        draggedItem.level = targetItem.level + 1;
        
        // Strategy 1: Set order for default case
        const targetChildren = appState.bomItems.filter(i => 
            i.parentId === targetItem.id && i.id !== draggedItem.id
        );
        const maxChildOrder = targetChildren.length > 0 
            ? Math.max(...targetChildren.map(c => c.order !== undefined ? c.order : 0))
            : -1;
        draggedItem.order = maxChildOrder + 1;
    }
    
    // Update all children's levels
    function updateChildLevels(parentId, newLevel) {
        appState.bomItems.forEach(child => {
            if (child.parentId === parentId) {
                child.level = newLevel + 1;
                updateChildLevels(child.id, child.level);
            }
        });
    }
    updateChildLevels(draggedItem.id, draggedItem.level);
    
    if (oldParentId !== targetItem.id) {
        trackHierarchyChange(draggedItem.id, oldParentId, targetItem.id);
        markItemChanged(draggedItem.id);
    }
    
    updateCosts();
    renderBomTable();
}

// Calculate Costs
function updateCosts() {
    console.log('updateCosts() called');
    // Reset totals at the start - this is critical!
    let totalPartCost = 0;
    let totalFactoryCost = 0;
    
    console.log('BOM items count:', appState.bomItems.length);
    
    // Ensure all quantities are valid numbers
    appState.bomItems.forEach((item, index) => {
        if (typeof item.quantity !== 'number' || isNaN(item.quantity)) {
            console.log(`Item ${index} (${item.id}) has invalid quantity, setting to 0`);
            item.quantity = 0;
        }
        if (typeof item.partCost !== 'number' || isNaN(item.partCost)) {
            item.partCost = 0;
        }
        if (typeof item.factoryCost !== 'number' || isNaN(item.factoryCost)) {
            item.factoryCost = 0;
        }
    });
    
    function calculateItemCost(item, parentQty = 1) {
        // Ensure parentQty is a valid number (default to 1 if invalid)
        parentQty = typeof parentQty === 'number' && !isNaN(parentQty) && parentQty >= 0 ? parentQty : 1;
        
        // Ensure item quantity and costs are valid numbers (allow 0 for quantity)
        const itemQty = typeof item.quantity === 'number' && !isNaN(item.quantity) && item.quantity >= 0 ? item.quantity : 0;
        const itemPartCostValue = typeof item.partCost === 'number' && !isNaN(item.partCost) ? item.partCost : 0;
        const itemFactoryCostValue = typeof item.factoryCost === 'number' && !isNaN(item.factoryCost) ? item.factoryCost : 0;
        
        // Calculate cost: quantity * parent quantity * unit cost
        // This properly accounts for hierarchical quantities
        const itemPartCost = itemQty * parentQty * itemPartCostValue;
        const itemFactoryCost = itemQty * parentQty * itemFactoryCostValue;
        
        totalPartCost += itemPartCost;
        totalFactoryCost += itemFactoryCost;
        
        // Calculate children - pass the effective quantity (item quantity * parent quantity)
        // This ensures child costs are multiplied by parent quantities correctly
        const effectiveQty = itemQty * parentQty;
        appState.bomItems.forEach(child => {
            if (child.parentId === item.id) {
                calculateItemCost(child, effectiveQty);
            }
        });
    }
    
    // Calculate from root items
    appState.bomItems.forEach(item => {
        if (!item.parentId) {
            calculateItemCost(item);
        }
    });
    
    // Update all cost displays - ensure elements exist
    const totalCostEl = document.getElementById('totalCost');
    const totalPartCostEl = document.getElementById('totalPartCost');
    const totalFactoryCostEl = document.getElementById('totalFactoryCost');
    
    const totalCost = (totalPartCost + totalFactoryCost).toFixed(2);
    const partCost = totalPartCost.toFixed(2);
    const factoryCost = totalFactoryCost.toFixed(2);
    
    console.log('Calculated costs - Part:', partCost, 'Factory:', factoryCost, 'Total:', totalCost);
    console.log('DOM elements - totalCostEl:', totalCostEl, 'totalPartCostEl:', totalPartCostEl, 'totalFactoryCostEl:', totalFactoryCostEl);
    
    if (totalCostEl) {
        totalCostEl.textContent = totalCost;
        console.log('Updated totalCost element to:', totalCost);
    } else {
        console.error('totalCostEl not found!');
    }
    if (totalPartCostEl) {
        totalPartCostEl.textContent = partCost;
        console.log('Updated totalPartCost element to:', partCost);
    } else {
        console.error('totalPartCostEl not found!');
    }
    if (totalFactoryCostEl) {
        totalFactoryCostEl.textContent = factoryCost;
        console.log('Updated totalFactoryCost element to:', factoryCost);
    } else {
        console.error('totalFactoryCostEl not found!');
    }
}

// Render Search Results
function renderSearchResults() {
    const container = document.getElementById('searchResults');
    container.innerHTML = '';
    
    appState.filteredSearchItems.forEach(item => {
        const resultDiv = createSearchResultItem(item);
        container.appendChild(resultDiv);
    });
    
    document.getElementById('resultsCount').textContent = 
        `Showing ${appState.filteredSearchItems.length} of ${appState.searchItems.length} results`;
}

// Create Search Result Item
function createSearchResultItem(item) {
    const div = document.createElement('div');
    div.className = 'search-result-item';
    div.dataset.itemId = item.id;
    div.draggable = true;
    if (appState.itemDetailsVisible && appState.selectedItemForDetails && appState.selectedItemForDetails.id === item.id) {
        div.classList.add('selected-details');
    }
    div.style.position = 'relative';
    div.innerHTML = `
        <button type="button" class="search-result-add-btn" title="Add to BOM" aria-label="Add to BOM" draggable="false">+</button>
        <div class="search-result-header">
            <div class="search-result-icon">IMG</div>
            <div class="search-result-number">${item.descriptor.substring(0, 4)}</div>
            <div class="search-result-descriptor">${item.descriptor}</div>
        </div>
        <div class="search-result-details">
            #${item.dmsId} [REV:w]
        </div>
        <div class="search-result-details" style="font-size: 10px; color: #666;">
            ${item.urn}
        </div>
        <div class="search-result-props">
            <div class="search-result-prop">
                <span class="search-result-prop-label">Part Cost:</span>
                <span class="search-result-prop-value">$${item.partCost.toFixed(2)}</span>
            </div>
            <div class="search-result-prop">
                <span class="search-result-prop-label">Factory Cost:</span>
                <span class="search-result-prop-value">$${item.factoryCost.toFixed(2)}</span>
            </div>
            <div class="search-result-prop">
                <span class="search-result-prop-label">Classification:</span>
                <span class="search-result-prop-value">${item.classification}</span>
            </div>
            <div class="search-result-prop">
                <span class="search-result-prop-label">UOM:</span>
                <span class="search-result-prop-value">${item.uom || 'EACH'}</span>
            </div>
        </div>
    `;
    
    // Plus button: add to BOM (fulfill unfilled classification or add to bottom)
    const addBtn = div.querySelector('.search-result-add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const fulfillClassification = appState.templateMode ? appState.selectedUnfilledClassification : null;
            addSearchItemToBom(item, { fulfillClassification: fulfillClassification || undefined });
        });
    }

    // Drag handlers (don't start drag when clicking the plus button)
    div.addEventListener('dragstart', (e) => {
        if (e.target.closest('.search-result-add-btn')) {
            e.preventDefault();
            return;
        }
        console.log('[DRAG START] Search item:', item.id, item.descriptor);
        
        e.dataTransfer.setData('text/plain', item.id);
        e.dataTransfer.effectAllowed = 'copy'; // Allow copy for search items
        e.dataTransfer.setData('drag-source', 'search'); // Mark as from search
        div.classList.add('dragging');
        
        // Store global drag state (Strategy 1 & 2)
        appState.dragState.isDragging = true;
        appState.dragState.source = 'search';
        appState.dragState.draggedId = item.id;
        appState.dragState.draggedItem = item;
        
        console.log('[DRAG START] Set drag state:', appState.dragState);
    });
    
    div.addEventListener('dragend', () => {
        console.log('[DRAG END] Search item');
        div.classList.remove('dragging');
        
        // Clear global drag state (Strategy 1 & 2)
        appState.dragState.isDragging = false;
        appState.dragState.source = null;
        appState.dragState.draggedId = null;
        appState.dragState.draggedItem = null;
        
        // Remove all drag indicators
        document.querySelectorAll('.drag-indicator-line, .drag-tooltip').forEach(el => {
            el.remove();
        });
        document.querySelectorAll('.bom-item-row').forEach(r => {
            r.classList.remove('drag-over', 'drag-over-child', 'drag-over-sibling', 'drag-over-insert-above', 'drag-over-insert-below', 'drag-from-search', 'drag-from-bom');
        });
    });
    
    // Click handler: swap mode takes precedence; otherwise if Item Details on, show in pane
    div.addEventListener('click', (e) => {
        e.stopPropagation();
        if (appState.swapMode && appState.swapItemId) {
            console.log('Search result clicked in swap mode, swapping item:', appState.swapItemId, 'with:', item.descriptor);
            swapItem(appState.swapItemId, item);
            return;
        }
        if (appState.itemDetailsVisible) {
            appState.selectedItemForDetails = item;
            renderItemDetailsPane();
            updateDetailsSelectionUI();
        }
    });
    
    // Visual feedback when in swap mode
    if (appState.swapMode) {
        div.classList.add('swap-target');
        div.style.cursor = 'pointer';
    }
    
    // Note: Drop handling is done on the table rows and tbody, not here
    // The dragstart sets the data, and the drop handlers in the table will pick it up
    
    return div;
}

// Perform Search (apply query and swap/unfilled filters)
function performSearch() {
    applySearchFilters();
    renderSearchResults();
}

// Template Mode
function toggleTemplateMode() {
    appState.templateMode = !appState.templateMode;
    const btn = document.getElementById('templateToggle');
    const promoteAllBtn = document.getElementById('promoteAllBtn');
    
    if (appState.templateMode) {
        btn.classList.add('active');
        promoteAllBtn.style.display = 'block';
    } else {
        btn.classList.remove('active');
        promoteAllBtn.style.display = 'none';
        // Remove placeholder rows when template mode is off
        removeTemplatePlaceholderRows();
    }
    
    renderBomTable();
}

// Remove template placeholder rows
function removeTemplatePlaceholderRows() {
    const tbody = document.getElementById('bomTableBody');
    if (!tbody) return;
    
    const placeholderRows = tbody.querySelectorAll('.template-placeholder-row');
    placeholderRows.forEach(row => row.remove());
}

// Add placeholder rows for unfilled template items
function addUnfilledTemplateRows() {
    const tbody = document.getElementById('bomTableBody');
    if (!tbody) return;
    
    // Remove existing placeholder rows first
    const existingPlaceholders = tbody.querySelectorAll('.template-placeholder-row');
    existingPlaceholders.forEach(row => row.remove());
    
    // Find which template items don't have matching BOM items
    const filledClassifications = new Set();
    appState.bomItems.forEach(item => {
        filledClassifications.add(item.classification);
    });
    
    // Add rows for unfilled template items
    appState.templateBom.forEach((templateItem, index) => {
        if (!filledClassifications.has(templateItem.classification)) {
            // Create a placeholder row for this unfilled template item
            const row = document.createElement('tr');
            row.className = 'bom-item-row template-placeholder-row';
            row.dataset.templateId = templateItem.id;
            
            // Hierarchy number (empty for placeholder)
            const hierarchyNumCell = document.createElement('td');
            hierarchyNumCell.className = 'col-hierarchy-num';
            hierarchyNumCell.textContent = '';
            row.appendChild(hierarchyNumCell);
            
            // Template classification column
            const templateColCell = document.createElement('td');
            templateColCell.className = 'col-template-classification template-unfilled-cell';
            populateUnfilledTemplateCell(templateColCell, templateItem);
            row.appendChild(templateColCell);
            
            // Empty cells for other columns
            const emptyCell = document.createElement('td');
            emptyCell.className = 'col-hierarchy';
            row.appendChild(emptyCell);
            
            const emptyCell2 = document.createElement('td');
            emptyCell2.className = 'col-descriptor';
            row.appendChild(emptyCell2);
            
            const emptyCell3 = document.createElement('td');
            emptyCell3.className = 'col-urn';
            row.appendChild(emptyCell3);
            
            const emptyCell4 = document.createElement('td');
            emptyCell4.className = 'col-dmsid';
            row.appendChild(emptyCell4);
            
            const emptyCellUom = document.createElement('td');
            emptyCellUom.className = 'col-uom';
            row.appendChild(emptyCellUom);
            
            const emptyCell5 = document.createElement('td');
            emptyCell5.className = 'col-quantity';
            row.appendChild(emptyCell5);
            
            const emptyCell6 = document.createElement('td');
            emptyCell6.className = 'col-partcost';
            row.appendChild(emptyCell6);
            
            const emptyCell7 = document.createElement('td');
            emptyCell7.className = 'col-factorycost';
            row.appendChild(emptyCell7);
            
            const emptyCell8 = document.createElement('td');
            emptyCell8.className = 'col-classification';
            row.appendChild(emptyCell8);
            
            tbody.appendChild(row);
        }
    });
}

// Populate an unfilled template cell
function populateUnfilledTemplateCell(cell, templateItem) {
    cell.innerHTML = '';
    cell.classList.remove('template-unfilled');
    cell.classList.add('template-unfilled-cell');
    
    const templateDiv = document.createElement('div');
    templateDiv.className = 'template-cell-content unfilled';
    
    const classificationDiv = document.createElement('div');
    classificationDiv.className = 'template-classification-text';
    classificationDiv.textContent = templateItem.classification;
    templateDiv.appendChild(classificationDiv);
    
    const descriptorDiv = document.createElement('div');
    descriptorDiv.className = 'template-descriptor-text';
    descriptorDiv.textContent = templateItem.descriptor;
    templateDiv.appendChild(descriptorDiv);
    
    // Make clickable to search by classification
    templateDiv.style.cursor = 'pointer';
    templateDiv.addEventListener('click', (e) => {
        if (!e.target.closest('.template-cell-actions') && !e.target.closest('button')) {
            searchByClassification(templateItem.classification);
        }
    });
    
    // Make droppable
    templateDiv.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        templateDiv.classList.add('drag-over');
    });
    
    templateDiv.addEventListener('dragleave', () => {
        templateDiv.classList.remove('drag-over');
    });
    
    templateDiv.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        templateDiv.classList.remove('drag-over');
        
        const draggedId = e.dataTransfer.getData('text/plain');
        if (draggedId) {
            handleTemplateDrop(draggedId, templateItem);
        }
    });
    
    // Add hover actions
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'template-cell-actions';
    actionsDiv.style.display = 'none';
    
    // Search button
    const searchBtn = document.createElement('button');
    searchBtn.className = 'template-action-btn';
    searchBtn.innerHTML = '🔍';
    searchBtn.title = 'Search';
    searchBtn.draggable = false;
    searchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        searchByClassification(templateItem.classification);
    });
    actionsDiv.appendChild(searchBtn);
    
    // Promote button
    const promoteBtn = document.createElement('button');
    promoteBtn.className = 'template-action-btn promote-btn';
    promoteBtn.textContent = 'Promote';
    promoteBtn.draggable = false;
    promoteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        promoteTemplateItem(templateItem);
    });
    actionsDiv.appendChild(promoteBtn);
    
    // Create button
    const createBtn = document.createElement('button');
    createBtn.className = 'template-action-btn create-btn';
    createBtn.textContent = 'Create';
    createBtn.draggable = false;
    createBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showCreateItemModal(templateItem.classification);
    });
    actionsDiv.appendChild(createBtn);
    
    templateDiv.appendChild(actionsDiv);
    
    // Show buttons on hover
    templateDiv.addEventListener('mouseenter', () => {
        actionsDiv.style.display = 'flex';
    });
    
    templateDiv.addEventListener('mouseleave', () => {
        actionsDiv.style.display = 'none';
    });
    
    cell.appendChild(templateDiv);
    cell.dataset.templateId = templateItem.id;
    cell.dataset.classification = templateItem.classification;
}

// Render Template Overlay (now just for positioning unfilled items that don't have BOM rows)
function renderTemplateOverlay() {
    // Remove any existing overlay
    removeTemplateOverlay();
    
    // For Strategy 1, we don't need an overlay - template data is in cells
    // But we might need placeholder rows for unfilled template items
    // For now, we'll handle this in updateTemplateCells
}

// Handle drop on template bucket
function handleTemplateDrop(draggedId, templateItem) {
    // Check if dragging from search results
    const searchItem = appState.searchItems.find(i => i.id === draggedId);
    if (searchItem) {
        // Check if classification matches
        if (searchItem.classification === templateItem.classification) {
            // Add search item to BOM - matches template bucket, not deviated
            // Strategy 2: Use helper function (should return false since it matches)
            const deviatedFromTemplate = checkIfDeviatedFromTemplate(searchItem);
            console.log('[TEMPLATE DROP] Search item deviation result:', deviatedFromTemplate, '(should be false for matching template)');
            
            // Strategy 1: Get max order of root items, add 1
            const rootItems = appState.bomItems.filter(i => !i.parentId);
            const maxRootOrder = rootItems.length > 0 
                ? Math.max(...rootItems.map(r => r.order !== undefined ? r.order : 0))
                : -1;
            
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                uom: searchItem.uom || 'EACH',
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: null,
                level: 0,
                order: maxRootOrder + 1,
                hasChanged: true,
                deviatedFromTemplate: deviatedFromTemplate
            };
            appState.bomItems.push(newItem);
            trackItemAdded(newItem);
            markItemChanged(newItem.id);
            updateCosts();
            renderBomTable();
            renderSearchResults();
        } else {
            alert(`Item classification "${searchItem.classification}" does not match template requirement "${templateItem.classification}"`);
        }
    } else {
        // Check if dragging from BOM
        const bomItem = appState.bomItems.find(i => i.id === draggedId);
        if (bomItem && bomItem.classification === templateItem.classification) {
            // Item already matches, just mark as changed if needed
            markItemChanged(bomItem.id);
            renderBomTable();
        } else if (bomItem) {
            alert(`Item classification "${bomItem.classification}" does not match template requirement "${templateItem.classification}"`);
        }
    }
}

// Search by Classification (e.g. when user clicks unfilled template cell)
function searchByClassification(classification) {
    document.getElementById('searchInput').value = classification;
    appState.selectedUnfilledClassification = classification;
    applySearchFilters();
    renderSearchResults();
    const sidebar = document.getElementById('searchSidebar');
    if (sidebar) {
        sidebar.classList.add('highlight');
        setTimeout(() => sidebar.classList.remove('highlight'), 3000);
        sidebar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// Apply search box query and optional swap/unfilled classification filter; set filteredSearchItems
function applySearchFilters() {
    const query = (document.getElementById('searchInput') && document.getElementById('searchInput').value) ? document.getElementById('searchInput').value.toLowerCase() : '';
    let filtered = appState.searchItems;
    if (query) {
        filtered = filtered.filter(item =>
            item.descriptor.toLowerCase().includes(query) ||
            (item.dmsId && item.dmsId.toString().includes(query)) ||
            (item.classification && item.classification.toLowerCase().includes(query))
        );
    }
    if (appState.swapMode && appState.swapClassificationFilter) {
        filtered = filtered.filter(item => item.classification === appState.swapClassificationFilter);
    }
    appState.filteredSearchItems = filtered;
}

// Add search item to BOM: fulfill unfilled classification bucket or add as root at bottom (deviated if applicable)
function addSearchItemToBom(searchItem, options) {
    options = options || {};
    const fulfillClassification = options.fulfillClassification || (appState.templateMode ? appState.selectedUnfilledClassification : null);
    const matchesUnfilled = fulfillClassification && searchItem.classification === fulfillClassification;
    const deviatedFromTemplate = matchesUnfilled ? false : checkIfDeviatedFromTemplate(searchItem);

    pushUndo();
    const rootItems = appState.bomItems.filter(i => !i.parentId);
    const maxRootOrder = rootItems.length > 0 ? Math.max(...rootItems.map(r => (r.order !== undefined ? r.order : 0))) : -1;
    const newItem = {
        id: `bom-${appState.nextId++}`,
        descriptor: searchItem.descriptor,
        urn: searchItem.urn,
        dmsId: searchItem.dmsId,
        quantity: 1,
        uom: searchItem.uom || 'EACH',
        partCost: searchItem.partCost,
        factoryCost: searchItem.factoryCost,
        classification: searchItem.classification,
        parentId: null,
        level: 0,
        order: maxRootOrder + 1,
        hasChanged: true,
        deviatedFromTemplate: deviatedFromTemplate
    };
    appState.bomItems.push(newItem);
    trackItemAdded(newItem);
    markItemChanged(newItem.id);
    updateCosts();
    renderBomTable();
    renderSearchResults();
}

// Promote Template Item (skipUndo: true when called from promoteAllUnfilled so batch is one undo)
function promoteTemplateItem(templateItem, skipUndo) {
    if (!skipUndo) pushUndo();
    // Strategy 1: Get max order of root items, add 1
    const rootItems = appState.bomItems.filter(i => !i.parentId);
    const maxRootOrder = rootItems.length > 0 
        ? Math.max(...rootItems.map(r => r.order !== undefined ? r.order : 0))
        : -1;
    
    const newItem = {
        id: `bom-${appState.nextId++}`,
        descriptor: templateItem.descriptor,
        urn: templateItem.urn || `urn:adsk.plm:tenant.workspace.item:TEMPLATE${appState.nextId}`,
        dmsId: templateItem.dmsId || `T${appState.nextId}`,
        quantity: 1,
        uom: templateItem.uom || 'EACH',
        partCost: templateItem.partCost,
        factoryCost: templateItem.factoryCost,
        classification: templateItem.classification,
        parentId: null,
        level: 0,
        order: maxRootOrder + 1, // Strategy 1: Set order
        hasChanged: true
    };
    
    appState.bomItems.push(newItem);
    trackItemAdded(newItem);
    markItemChanged(newItem.id);
    updateCosts();
    renderBomTable();
}

// Promote All Unfilled
function promoteAllUnfilled() {
    const unfilledTemplates = appState.templateBom.filter(templateItem => {
        const matchingItem = appState.bomItems.find(bomItem => 
            bomItem.classification === templateItem.classification
        );
        return !matchingItem;
    });
    if (unfilledTemplates.length > 0) {
        pushUndo();
    }
    unfilledTemplates.forEach(templateItem => {
        promoteTemplateItem(templateItem, true);
    });
}

// Show Create Item Modal
function showCreateItemModal(classification) {
    document.getElementById('newItemClassification').value = classification;
    document.getElementById('newItemDescriptor').value = '';
    document.getElementById('newItemPartCost').value = '';
    document.getElementById('newItemFactoryCost').value = '';
    document.getElementById('newItemUrn').value = '';
    document.getElementById('newItemDmsId').value = '';
    document.getElementById('createItemModal').style.display = 'flex';
}

// Handle Create Item
function handleCreateItem(e) {
    e.preventDefault();
    
    const classification = document.getElementById('newItemClassification').value;
    const descriptor = document.getElementById('newItemDescriptor').value;
    const partCost = parseFloat(document.getElementById('newItemPartCost').value) || 0;
    const factoryCost = parseFloat(document.getElementById('newItemFactoryCost').value) || 0;
    const urn = document.getElementById('newItemUrn').value || `urn:adsk.plm:tenant.workspace.item:NEW${appState.nextId}`;
    const dmsId = document.getElementById('newItemDmsId').value || `N${appState.nextId}`;
    
    // Strategy 1: Get max order of root items, add 1
    const rootItems = appState.bomItems.filter(i => !i.parentId);
    const maxRootOrder = rootItems.length > 0 
        ? Math.max(...rootItems.map(r => r.order !== undefined ? r.order : 0))
        : -1;
    
    const uom = document.getElementById('newItemUom').value || 'EACH';
    
    const newItem = {
        id: `bom-${appState.nextId++}`,
        descriptor: descriptor,
        urn: urn,
        dmsId: dmsId,
        quantity: 1,
        uom: uom,
        partCost: partCost,
        factoryCost: factoryCost,
        classification: classification,
        parentId: null,
        level: 0,
        order: maxRootOrder + 1, // Strategy 1: Set order
        hasChanged: true
    };
    
    pushUndo();
    appState.bomItems.push(newItem);
    trackItemAdded(newItem);
    markItemChanged(newItem.id);
    updateCosts();
    renderBomTable();
    
    document.getElementById('createItemModal').style.display = 'none';
}

// Swap Functionality
function initiateSwap(itemId) {
    console.log('Initiating swap for item:', itemId);
    const item = appState.bomItems.find(i => i.id === itemId);
    appState.swapMode = true;
    appState.swapItemId = itemId;
    appState.swapClassificationFilter = item && item.classification ? item.classification : null;
    
    const sidebar = document.getElementById('searchSidebar');
    if (sidebar) {
        sidebar.classList.add('highlight');
    }
    applySearchFilters();
    renderBomTable();
    renderSearchResults();
    updateCancelSwapButton();
}

function cancelSwap() {
    appState.swapMode = false;
    appState.swapItemId = null;
    appState.swapClassificationFilter = null;
    const sidebar = document.getElementById('searchSidebar');
    if (sidebar) sidebar.classList.remove('highlight');
    applySearchFilters();
    renderBomTable();
    renderSearchResults();
    updateCancelSwapButton();
}

function updateCancelSwapButton() {
    const hint = document.getElementById('searchSwapHint');
    if (hint) {
        hint.style.display = appState.swapMode && appState.swapClassificationFilter ? 'block' : 'none';
        if (appState.swapClassificationFilter) {
            hint.textContent = 'Showing same classification for swap: ' + appState.swapClassificationFilter;
        }
    }
}

function swapItem(itemId, replacementItem) {
    console.log('Swapping item:', itemId, 'with:', replacementItem.descriptor);
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!item) {
        console.error('Item not found for swap:', itemId);
        return;
    }
    pushUndo();
    const oldDescriptor = item.descriptor;
    
    item.descriptor = replacementItem.descriptor;
    item.urn = replacementItem.urn;
    item.dmsId = replacementItem.dmsId;
    item.partCost = replacementItem.partCost;
    item.factoryCost = replacementItem.factoryCost;
    item.classification = replacementItem.classification;
    item.uom = replacementItem.uom || 'EACH';
    
    trackItemSwapped(itemId, oldDescriptor, replacementItem.descriptor);
    markItemChanged(item.id);
    
    appState.swapMode = false;
    appState.swapItemId = null;
    appState.swapClassificationFilter = null;
    
    const sidebar = document.getElementById('searchSidebar');
    if (sidebar) sidebar.classList.remove('highlight');
    
    updateCosts();
    applySearchFilters();
    renderBomTable();
    renderSearchResults();
    updateCancelSwapButton();
    console.log('Swap completed successfully');
}

// Delete Item
function deleteItem(itemId) {
    console.log('deleteItem called with itemId:', itemId);
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!item) {
        console.error('Item not found:', itemId);
        return;
    }
    pushUndo();
    console.log('Deleting item:', item.descriptor);
    
    // Find all children recursively
    function findChildren(parentId) {
        const children = appState.bomItems.filter(i => i.parentId === parentId);
        const allChildren = [...children];
        children.forEach(child => {
            allChildren.push(...findChildren(child.id));
        });
        return allChildren;
    }
    
    const childrenToDelete = findChildren(itemId);
    const allItemsToDelete = [item, ...childrenToDelete];
    
    // Track removal
    allItemsToDelete.forEach(itemToDelete => {
        trackItemRemoved(itemToDelete);
    });
    
    // Remove from BOM - collect IDs first, then remove by ID to avoid index issues
    const idsToDelete = new Set(allItemsToDelete.map(item => item.id));
    appState.bomItems = appState.bomItems.filter(bomItem => !idsToDelete.has(bomItem.id));
    
    // Update costs
    updateCosts();
    
    // Re-render table (this will also update template buckets)
    renderBomTable();
}

// Change Tracking
function markItemChanged(itemId) {
    const item = appState.bomItems.find(i => i.id === itemId);
    if (item) {
        item.hasChanged = true;
    }
}

function trackItemAdded(item) {
    appState.changes.added.push({
        id: item.id,
        parentId: item.parentId != null ? item.parentId : undefined,
        descriptor: item.descriptor,
        classification: item.classification,
        quantity: item.quantity,
        partCost: item.partCost,
        factoryCost: item.factoryCost
    });
}

function trackItemRemoved(item) {
    appState.changes.removed.push({
        id: item.id,
        parentId: item.parentId != null ? item.parentId : undefined,
        descriptor: item.descriptor,
        classification: item.classification,
        quantity: item.quantity,
        partCost: item.partCost,
        factoryCost: item.factoryCost
    });
}

function trackQuantityChange(itemId, oldQty, newQty) {
    // Ensure we have valid numbers
    const oldQtyNum = typeof oldQty === 'number' && !isNaN(oldQty) ? oldQty : 0;
    const newQtyNum = typeof newQty === 'number' && !isNaN(newQty) ? newQty : 0;
    
    // Skip if quantities are the same (with small epsilon for floating point)
    if (Math.abs(oldQtyNum - newQtyNum) < 0.001) {
        // If quantities are the same, remove from tracking if it exists
        const existingIndex = appState.changes.quantityChanged.findIndex(c => c.id === itemId);
        if (existingIndex > -1) {
            appState.changes.quantityChanged.splice(existingIndex, 1);
        }
        return;
    }
    
    // Find item to get descriptor
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!item) {
        console.error('Item not found for quantity change tracking:', itemId);
        return;
    }
    
    const existing = appState.changes.quantityChanged.find(c => c.id === itemId);
    if (existing) {
        // Update existing entry - keep original oldQuantity, update newQuantity
        existing.newQuantity = newQtyNum;
        existing.descriptor = item.descriptor; // Update descriptor in case it changed
    } else {
        // Create new entry
        appState.changes.quantityChanged.push({
            id: itemId,
            descriptor: item.descriptor,
            oldQuantity: oldQtyNum,
            newQuantity: newQtyNum
        });
    }
}

function trackHierarchyChange(itemId, oldParentId, newParentId) {
    const item = appState.bomItems.find(i => i.id === itemId);
    const oldParent = oldParentId ? appState.bomItems.find(i => i.id === oldParentId) : null;
    const newParent = newParentId ? appState.bomItems.find(i => i.id === newParentId) : null;
    
    appState.changes.hierarchyChanged.push({
        id: itemId,
        descriptor: item.descriptor,
        oldParentId: oldParentId || null,
        newParentId: newParentId || null,
        oldParent: oldParent ? oldParent.descriptor : 'Root',
        newParent: newParent ? newParent.descriptor : 'Root'
    });
}

function trackItemSwapped(itemId, oldDescriptor, newDescriptor) {
    // Remove from added if it was just added
    appState.changes.added = appState.changes.added.filter(a => a.id !== itemId);
    
    // Add swap change
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!appState.changes.swapped) {
        appState.changes.swapped = [];
    }
    appState.changes.swapped.push({
        id: itemId,
        descriptor: item.descriptor,
        oldDescriptor: oldDescriptor,
        newDescriptor: newDescriptor
    });
}

// ----- Edited subassemblies (for commit summary) -----
function getSubtreeIds(parentId, items) {
    const ids = new Set([parentId]);
    function addChildren(pid) {
        items.filter(function (i) { return i.parentId === pid; }).forEach(function (i) {
            ids.add(i.id);
            addChildren(i.id);
        });
    }
    addChildren(parentId);
    return ids;
}

function getEditedSubassemblies() {
    const items = appState.bomItems;
    const parentIds = new Set(items.map(function (i) { return i.parentId; }).filter(Boolean));
    const edited = [];

    parentIds.forEach(function (subId) {
        const subtree = getSubtreeIds(subId, items);
        const sub = items.find(function (i) { return i.id === subId; });
        if (!sub) return;

        let touched = false;
        (appState.changes.removed || []).forEach(function (r) {
            if (r.parentId != null && subtree.has(r.parentId)) touched = true;
            if (subtree.has(r.id)) touched = true;
        });
        if (touched) { edited.push(sub); return; }

        (appState.changes.added || []).forEach(function (a) {
            if (a.parentId != null && subtree.has(a.parentId)) touched = true;
        });
        if (touched) { edited.push(sub); return; }

        (appState.changes.hierarchyChanged || []).forEach(function (h) {
            if ((h.oldParentId != null && subtree.has(h.oldParentId)) ||
                (h.newParentId != null && subtree.has(h.newParentId)) ||
                subtree.has(h.id)) touched = true;
        });
        if (touched) { edited.push(sub); return; }

        (appState.changes.quantityChanged || []).forEach(function (q) {
            if (subtree.has(q.id)) touched = true;
        });
        if (touched) edited.push(sub);
    });

    return edited;
}

function getItemDepth(itemId, items) {
    var d = 0;
    var item = items.find(function (i) { return i.id === itemId; });
    while (item && item.parentId) {
        d++;
        item = items.find(function (i) { return i.id === item.parentId; });
    }
    return d;
}

function cloneSubtree(oldId, items, newParentId, nextIdRef) {
    var idMap = {};
    var result = [];
    function cloneOne(id, parentId) {
        var it = items.find(function (i) { return i.id === id; });
        if (!it) return;
        var newId = 'bom-' + (nextIdRef.nextId++);
        idMap[id] = newId;
        var copy = JSON.parse(JSON.stringify(it));
        copy.id = newId;
        copy.parentId = parentId;
        copy.hasChanged = false;
        result.push(copy);
        items.filter(function (i) { return i.parentId === id; }).forEach(function (child) {
            cloneOne(child.id, newId);
        });
    }
    cloneOne(oldId, newParentId);
    return result;
}

function applyCreateNewSubassemblies(selectedSubassemblyIds) {
    if (!selectedSubassemblyIds || selectedSubassemblyIds.length === 0) return;
    var items = appState.bomItems;
    var nextIdRef = { nextId: appState.nextId };
    var depthOrder = selectedSubassemblyIds.slice().sort(function (a, b) {
        return getItemDepth(b, items) - getItemDepth(a, items);
    });
    depthOrder.forEach(function (subId) {
        var sub = items.find(function (i) { return i.id === subId; });
        if (!sub) return;
        var subtreeOldIds = getSubtreeIds(subId, items);
        var newItems = cloneSubtree(subId, items, sub.parentId, nextIdRef);
        appState.bomItems = appState.bomItems.filter(function (i) { return !subtreeOldIds.has(i.id); });
        newItems.forEach(function (n) { appState.bomItems.push(n); });
    });
    if (nextIdRef.nextId > appState.nextId) appState.nextId = nextIdRef.nextId;
}

// Commit Flow
function showCommitModal() {
    const summaryDiv = document.getElementById('changesSummary');
    summaryDiv.innerHTML = '';
    
    // Added items
    if (appState.changes.added.length > 0) {
        const section = createChangeSection('Added Items', appState.changes.added.map(item => 
            `${item.descriptor} (${item.classification}) - Qty: ${item.quantity}, Part Cost: $${item.partCost.toFixed(2)}, Factory Cost: $${item.factoryCost.toFixed(2)}`
        ));
        summaryDiv.appendChild(section);
    }
    
    // Removed items
    if (appState.changes.removed.length > 0) {
        const section = createChangeSection('Removed Items', appState.changes.removed.map(item => 
            `${item.descriptor} (${item.classification})`
        ));
        summaryDiv.appendChild(section);
    }
    
    // Quantity changes
    if (appState.changes.quantityChanged.length > 0) {
        const section = createChangeSection('Quantity Changes', appState.changes.quantityChanged.map(change => 
            `${change.descriptor}: ${change.oldQuantity} → ${change.newQuantity}`
        ));
        summaryDiv.appendChild(section);
    }
    
    // Hierarchy changes
    if (appState.changes.hierarchyChanged.length > 0) {
        const section = createChangeSection('Hierarchy Changes', appState.changes.hierarchyChanged.map(change => 
            `${change.descriptor}: ${change.oldParent} → ${change.newParent}`
        ));
        summaryDiv.appendChild(section);
    }
    
    // Swapped items
    if (appState.changes.swapped && appState.changes.swapped.length > 0) {
        const section = createChangeSection('Swapped Items', appState.changes.swapped.map(change => 
            `${change.oldDescriptor} → ${change.newDescriptor}`
        ));
        summaryDiv.appendChild(section);
    }
    
    // Edited subassemblies: list with "Create new subassembly" checkboxes
    const editedSubs = getEditedSubassemblies();
    if (editedSubs.length > 0) {
        const section = document.createElement('div');
        section.className = 'change-section edited-subassemblies-section';
        const h3 = document.createElement('h3');
        h3.textContent = 'Edited subassemblies';
        section.appendChild(h3);
        const p = document.createElement('p');
        p.className = 'edited-subassemblies-hint';
        p.textContent = 'Select subassemblies where a new subassembly should be created and added to the BOM instead of modifying the existing one.';
        section.appendChild(p);
        const list = document.createElement('div');
        list.className = 'edited-subassemblies-list';
        editedSubs.forEach(function (sub) {
            const row = document.createElement('label');
            row.className = 'edited-subassembly-row';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.name = 'createNewSubassembly';
            cb.value = sub.id;
            cb.className = 'create-new-subassembly-cb';
            row.appendChild(cb);
            const text = document.createElement('span');
            text.textContent = sub.descriptor + (sub.urn ? ' (' + sub.urn + ')' : '');
            row.appendChild(text);
            list.appendChild(row);
        });
        section.appendChild(list);
        summaryDiv.appendChild(section);
    }
    
    if (summaryDiv.children.length === 0) {
        summaryDiv.innerHTML = '<p style="text-align: center; color: #999;">No changes to commit</p>';
    }
    
    document.getElementById('commitModal').style.display = 'flex';
    document.getElementById('commitProgress').style.display = 'none';
}

function createChangeSection(title, items) {
    const section = document.createElement('div');
    section.className = 'change-section';
    
    const h3 = document.createElement('h3');
    h3.textContent = title;
    section.appendChild(h3);
    
    items.forEach(itemText => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'change-item';
        itemDiv.innerHTML = `<div class="change-item-label">${itemText}</div>`;
        section.appendChild(itemDiv);
    });
    
    return section;
}

function handleCommit() {
    var totalChanges =
        appState.changes.added.length +
        appState.changes.removed.length +
        appState.changes.quantityChanged.length +
        appState.changes.hierarchyChanged.length +
        (appState.changes.swapped ? appState.changes.swapped.length : 0);
    
    if (totalChanges === 0) {
        document.getElementById('commitModal').style.display = 'none';
        return;
    }
    
    var createNewCbs = document.querySelectorAll('input.create-new-subassembly-cb:checked');
    var selectedIds = [];
    createNewCbs.forEach(function (cb) { selectedIds.push(cb.value); });
    applyCreateNewSubassemblies(selectedIds);
    
    var progressDiv = document.getElementById('commitProgress');
    const progressText = document.getElementById('progressText');
    const progressFill = document.getElementById('progressFill');
    
    progressDiv.style.display = 'block';
    document.getElementById('commitBtn').disabled = true;
    
    let completed = 0;
    const interval = setInterval(() => {
        completed++;
        const percentage = (completed / totalChanges) * 100;
        
        progressText.textContent = `${completed} of ${totalChanges} changes committed`;
        progressFill.style.width = `${percentage}%`;
        progressFill.textContent = `${Math.round(percentage)}%`;
        
        if (completed >= totalChanges) {
            clearInterval(interval);
            setTimeout(() => {
                // Reset changes
                appState.changes = {
                    added: [],
                    removed: [],
                    quantityChanged: [],
                    hierarchyChanged: [],
                    swapped: []
                };
                
                // Clear change indicators
                appState.bomItems.forEach(item => {
                    item.hasChanged = false;
                });
                
                // Update original state
                appState.originalBomItems = JSON.parse(JSON.stringify(appState.bomItems));
                
                document.getElementById('commitModal').style.display = 'none';
                document.getElementById('commitBtn').disabled = false;
                renderBomTable();
            }, 1000);
        }
    }, 300);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
