// BOM Editor Application Logic

// Application State
const appState = {
    bomItems: [],
    originalBomItems: [],
    searchItems: searchItems,
    filteredSearchItems: searchItems,
    templateMode: false,
    templateBom: templateBom,
    swapMode: false,
    swapItemId: null,
    changes: {
        added: [],
        removed: [],
        quantityChanged: [],
        hierarchyChanged: []
    },
    nextId: 1000
};

// Initialize Application
function init() {
    // Deep copy initial BOM items and ensure hasChanged is false
    appState.bomItems = JSON.parse(JSON.stringify(initialBomItems));
    appState.bomItems.forEach(item => {
        item.hasChanged = false;
    });
    appState.originalBomItems = JSON.parse(JSON.stringify(initialBomItems));
    appState.originalBomItems.forEach(item => {
        item.hasChanged = false;
    });
    
    renderBomTable();
    renderSearchResults();
    updateCosts();
    setupEventListeners();
}

// Setup Event Listeners
function setupEventListeners() {
    // Template mode toggle
    document.getElementById('templateToggle').addEventListener('click', toggleTemplateMode);
    
    // Promote all button
    document.getElementById('promoteAllBtn').addEventListener('click', promoteAllUnfilled);
    
    // Save/Commit button
    document.getElementById('saveBtn').addEventListener('click', showCommitModal);
    
    // Search
    document.getElementById('searchBtn').addEventListener('click', performSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
    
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
}

// Render BOM Table
function renderBomTable() {
    // Update table header based on template mode
    updateTableHeader();
    
    const tbody = document.getElementById('bomTableBody');
    tbody.innerHTML = '';
    
    const depth = parseInt(document.getElementById('bomDepth').value);
    const sortedItems = getHierarchicalItems(appState.bomItems, depth);
    
    sortedItems.forEach(item => {
        const row = createBomRow(item);
        tbody.appendChild(row);
    });
    
    // Add drop handler to tbody for adding items at root level
    setupTableDropHandlers(tbody);
    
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
    
    if (appState.templateMode) {
        // Add template classification column if it doesn't exist
        if (!existingTemplateCol) {
            const templateCol = document.createElement('th');
            templateCol.className = 'col-template-classification';
            templateCol.textContent = 'Template Classification';
            // Insert after hierarchy column
            thead.insertBefore(templateCol, thead.children[1]);
        }
    } else {
        // Remove template classification column if it exists
        if (existingTemplateCol) {
            existingTemplateCol.remove();
        }
    }
}

// Setup drop handlers for table body
function setupTableDropHandlers(tbody) {
    // Remove any existing listeners by cloning (avoids duplicate handlers)
    const oldTbody = tbody;
    const newTbody = oldTbody.cloneNode(true);
    oldTbody.parentNode.replaceChild(newTbody, oldTbody);
    
    newTbody.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    });
    
    newTbody.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const draggedId = e.dataTransfer.getData('text/plain');
        if (draggedId) {
            // Check if from search
            const searchItem = appState.searchItems.find(i => i.id === draggedId);
            if (searchItem) {
                // Add as root item
                const newItem = {
                    id: `bom-${appState.nextId++}`,
                    descriptor: searchItem.descriptor,
                    urn: searchItem.urn,
                    dmsId: searchItem.dmsId,
                    quantity: 1,
                    partCost: searchItem.partCost,
                    factoryCost: searchItem.factoryCost,
                    classification: searchItem.classification,
                    parentId: null,
                    level: 0,
                    hasChanged: true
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
        }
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
        
        // Get children and add them
        const children = childrenMap.get(item.id) || [];
        children.forEach((child, index) => {
            addItem(child, level + 1, hierarchyNum, index + 1);
        });
    }
    
    // Add root items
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
    row.dataset.itemId = item.id;
    row.draggable = true;
    
    if (item.hasChanged) {
        row.classList.add('item-changed');
    }
    
    if (appState.swapMode && appState.swapItemId === item.id) {
        row.classList.add('item-swapping');
    }
    
    // Hierarchy number (1, 1.1, 1.2, etc.)
    const hierarchyNumCell = document.createElement('td');
    hierarchyNumCell.className = 'col-hierarchy-num';
    hierarchyNumCell.textContent = item.hierarchyNum || '';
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
    
    // Quantity
    const qtyCell = document.createElement('td');
    qtyCell.className = 'col-quantity';
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.className = 'quantity-input';
    qtyInput.value = item.quantity;
    qtyInput.min = '0';
    qtyInput.step = '0.01';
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
    
    qtyInput.addEventListener('input', (e) => {
        // Get the current item
        const currentItem = appState.bomItems.find(i => i.id === item.id);
        if (!currentItem) {
            console.error('Item not found:', item.id);
            return;
        }
        
        const inputValue = e.target.value.trim();
        const newQty = inputValue === '' ? 0 : parseFloat(inputValue);
        
        // Only process if it's a valid number
        if (isNaN(newQty)) {
            return;
        }
        
        // Get the baseline quantity (original before this edit session)
        const oldQty = baselineQty;
        
        // Update the item quantity immediately
        currentItem.quantity = newQty;
        
        // Track the change (comparing to baseline, not current)
        trackQuantityChange(currentItem.id, oldQty, newQty);
        
        // Add highlight class - force it
        qtyInput.classList.add('quantity-changed');
        qtyInput.setAttribute('data-changed', 'true');
        
        // Update costs immediately - force update
        updateCosts();
        
        // Debug
        console.log('Quantity changed:', currentItem.descriptor, 'from', oldQty, 'to', newQty);
    });
    
    qtyInput.addEventListener('change', (e) => {
        // Get the current item
        const currentItem = appState.bomItems.find(i => i.id === item.id);
        if (!currentItem) {
            console.error('Item not found:', item.id);
            return;
        }
        
        const inputValue = e.target.value.trim();
        const newQty = inputValue === '' ? 0 : parseFloat(inputValue);
        
        if (isNaN(newQty)) {
            // Reset to baseline if invalid
            qtyInput.value = baselineQty;
            currentItem.quantity = baselineQty;
            updateCosts();
            return;
        }
        
        // Get the baseline quantity
        const oldQty = baselineQty;
        
        // Update the item quantity
        currentItem.quantity = newQty;
        
        // Track the change
        trackQuantityChange(currentItem.id, oldQty, newQty);
        
        // Add highlight class
        qtyInput.classList.add('quantity-changed');
        
        // Update costs
        updateCosts();
        
        // Re-render to update visual state (highlight will be preserved via state check)
        renderBomTable();
    });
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
    
    // Actions (hover)
    const actionsCell = document.createElement('td');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'item-actions';
    
    // Swap button - only show for non-top-level items
    if (item.parentId !== null && item.level > 0) {
        const swapBtn = document.createElement('button');
        swapBtn.className = 'action-btn swap-btn';
        swapBtn.textContent = 'Swap';
        swapBtn.draggable = false; // Prevent button from blocking row drag
        swapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            initiateSwap(item.id);
        });
        actionsDiv.appendChild(swapBtn);
    }
    
    // Delete button - show for all items
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'action-btn delete-btn';
    deleteBtn.innerHTML = '🗑️';
    deleteBtn.title = 'Delete';
    deleteBtn.draggable = false; // Prevent button from blocking row drag
    deleteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteItem(item.id);
    });
    actionsDiv.appendChild(deleteBtn);
    
    actionsCell.appendChild(actionsDiv);
    row.appendChild(actionsCell);
    
    // Drag and drop handlers
    row.addEventListener('dragstart', (e) => {
        // Only start drag if not clicking on input or button
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
            e.preventDefault();
            return;
        }
        e.dataTransfer.setData('text/plain', item.id);
        e.dataTransfer.effectAllowed = 'move';
        row.classList.add('dragging');
    });
    
    row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
    });
    
    row.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        row.classList.add('drag-over');
    });
    
    row.addEventListener('dragleave', (e) => {
        // Only remove if actually leaving the row (not just moving to child element)
        if (!row.contains(e.relatedTarget)) {
            row.classList.remove('drag-over');
        }
    });
    
    row.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        row.classList.remove('drag-over');
        
        const draggedId = e.dataTransfer.getData('text/plain');
        if (draggedId) {
            handleDrop(draggedId, item.id, row);
        }
    });
    
    return row;
}

// Handle Drop (Drag and Drop)
function handleDrop(draggedId, targetId, targetRow) {
    // Check if dragging from search results first
    const searchItem = appState.searchItems.find(i => i.id === draggedId);
    if (searchItem) {
        const targetItem = appState.bomItems.find(i => i.id === targetId);
        if (targetItem) {
            // Add search item as child of target
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: targetItem.id,
                level: targetItem.level + 1,
                hasChanged: true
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
    
    // Move BOM item
    const draggedItem = appState.bomItems.find(i => i.id === draggedId);
    const targetItem = appState.bomItems.find(i => i.id === targetId);
    
    if (!draggedItem || !targetItem || draggedId === targetId) return;
    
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
    
    // Move within BOM
    const oldParentId = draggedItem.parentId;
    draggedItem.parentId = targetItem.id;
    draggedItem.level = targetItem.level + 1;
    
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
    // Reset totals at the start - this is critical!
    let totalPartCost = 0;
    let totalFactoryCost = 0;
    
    // Ensure all quantities are valid numbers
    appState.bomItems.forEach(item => {
        if (typeof item.quantity !== 'number' || isNaN(item.quantity)) {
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
    
    if (totalCostEl) {
        totalCostEl.textContent = totalCost;
    }
    if (totalPartCostEl) {
        totalPartCostEl.textContent = partCost;
    }
    if (totalFactoryCostEl) {
        totalFactoryCostEl.textContent = factoryCost;
    }
    
    // Debug log to verify calculation
    console.log('Costs updated - Part:', partCost, 'Factory:', factoryCost, 'Total:', totalCost);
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
    
    div.innerHTML = `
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
        </div>
    `;
    
    // Drag handlers
    div.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', item.id);
        e.dataTransfer.effectAllowed = 'copy';
        div.classList.add('dragging');
    });
    
    div.addEventListener('dragend', () => {
        div.classList.remove('dragging');
    });
    
    // Click handler for swap mode
    div.addEventListener('click', () => {
        if (appState.swapMode && appState.swapItemId) {
            swapItem(appState.swapItemId, item);
        }
    });
    
    // Note: Drop handling is done on the table rows and tbody, not here
    // The dragstart sets the data, and the drop handlers in the table will pick it up
    
    return div;
}

// Perform Search
function performSearch() {
    const query = document.getElementById('searchInput').value.toLowerCase();
    const filter = document.querySelector('input[name="filter"]:checked').value;
    
    let filtered = appState.searchItems;
    
    if (query) {
        filtered = filtered.filter(item => 
            item.descriptor.toLowerCase().includes(query) ||
            item.dmsId.toString().includes(query) ||
            item.classification.toLowerCase().includes(query)
        );
    }
    
    // Filter by latest/all/working (simplified - just use all for demo)
    appState.filteredSearchItems = filtered;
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
            
            const emptyCell9 = document.createElement('td');
            emptyCell9.className = 'col-actions';
            row.appendChild(emptyCell9);
            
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
            // Add search item to BOM
            const newItem = {
                id: `bom-${appState.nextId++}`,
                descriptor: searchItem.descriptor,
                urn: searchItem.urn,
                dmsId: searchItem.dmsId,
                quantity: 1,
                partCost: searchItem.partCost,
                factoryCost: searchItem.factoryCost,
                classification: searchItem.classification,
                parentId: null,
                level: 0,
                hasChanged: true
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

// Search by Classification
function searchByClassification(classification) {
    document.getElementById('searchInput').value = classification;
    // Filter search results by classification
    appState.filteredSearchItems = appState.searchItems.filter(item => 
        item.classification === classification
    );
    renderSearchResults();
    // Highlight search sidebar
    const sidebar = document.getElementById('searchSidebar');
    sidebar.classList.add('highlight');
    setTimeout(() => {
        sidebar.classList.remove('highlight');
    }, 3000);
    sidebar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Promote Template Item
function promoteTemplateItem(templateItem) {
    const newItem = {
        id: `bom-${appState.nextId++}`,
        descriptor: templateItem.descriptor,
        urn: templateItem.urn || `urn:adsk.plm:tenant.workspace.item:TEMPLATE${appState.nextId}`,
        dmsId: templateItem.dmsId || `T${appState.nextId}`,
        quantity: 1,
        partCost: templateItem.partCost,
        factoryCost: templateItem.factoryCost,
        classification: templateItem.classification,
        parentId: null,
        level: 0,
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
    // Find all unfilled template buckets
    const unfilledTemplates = appState.templateBom.filter(templateItem => {
        const matchingItem = appState.bomItems.find(bomItem => 
            bomItem.classification === templateItem.classification
        );
        return !matchingItem;
    });
    
    // Promote each unfilled template bucket
    unfilledTemplates.forEach(templateItem => {
        promoteTemplateItem(templateItem);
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
    
    const newItem = {
        id: `bom-${appState.nextId++}`,
        descriptor: descriptor,
        urn: urn,
        dmsId: dmsId,
        quantity: 1,
        partCost: partCost,
        factoryCost: factoryCost,
        classification: classification,
        parentId: null,
        level: 0,
        hasChanged: true
    };
    
    appState.bomItems.push(newItem);
    trackItemAdded(newItem);
    markItemChanged(newItem.id);
    updateCosts();
    renderBomTable();
    
    document.getElementById('createItemModal').style.display = 'none';
}

// Swap Functionality
function initiateSwap(itemId) {
    appState.swapMode = true;
    appState.swapItemId = itemId;
    
    // Highlight search sidebar
    const sidebar = document.getElementById('searchSidebar');
    sidebar.classList.add('highlight');
    
    renderBomTable();
}

function swapItem(itemId, replacementItem) {
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!item) return;
    
    const oldDescriptor = item.descriptor;
    
    item.descriptor = replacementItem.descriptor;
    item.urn = replacementItem.urn;
    item.dmsId = replacementItem.dmsId;
    item.partCost = replacementItem.partCost;
    item.factoryCost = replacementItem.factoryCost;
    item.classification = replacementItem.classification;
    
    trackItemSwapped(itemId, oldDescriptor, replacementItem.descriptor);
    markItemChanged(item.id);
    
    appState.swapMode = false;
    appState.swapItemId = null;
    
    const sidebar = document.getElementById('searchSidebar');
    sidebar.classList.remove('highlight');
    
    updateCosts();
    renderBomTable();
}

// Delete Item
function deleteItem(itemId) {
    const item = appState.bomItems.find(i => i.id === itemId);
    if (!item) {
        console.error('Item not found:', itemId);
        return;
    }
    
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
    const totalChanges = 
        appState.changes.added.length +
        appState.changes.removed.length +
        appState.changes.quantityChanged.length +
        appState.changes.hierarchyChanged.length +
        (appState.changes.swapped ? appState.changes.swapped.length : 0);
    
    if (totalChanges === 0) {
        document.getElementById('commitModal').style.display = 'none';
        return;
    }
    
    const progressDiv = document.getElementById('commitProgress');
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
