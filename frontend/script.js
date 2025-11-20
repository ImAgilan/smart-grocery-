// Configuration
const API_URL = 'http://localhost:5000';

// State
let cart = [];
let availableItems = [];
let currentFocus = -1;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadCart();
    fetchAvailableItems();
    fetchExpiryReminders();
    setupAutocomplete();
    
    // Add event listener for Enter key on input
    const input = document.getElementById('itemInput');
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addItem();
        }
    });
});

// Fetch available items from backend
async function fetchAvailableItems() {
    try {
        const response = await fetch(`${API_URL}/health`);
        if (response.ok) {
            // Available items list
            availableItems = [
               "Instant food products","UHT-milk","abrasive cleaner","artif. sweetener","baby cosmetics",
"baby food","bags","baking powder","bathroom cleaner","beef","berries","beverages","bottled beer",
"bottled water","brandy","brown bread","butter","butter milk","cake bar","candles","candy",
"canned beer","canned fish","canned fruit","canned vegetables","cat food","cereals","chewing gum",
"chicken","chocolate","chocolate marshmallow","citrus fruit","cleaner","cling film/bags",
"cocoa drinks","coffee","condensed milk","cooking chocolate","cookware","cream","cream cheese",
"curd","curd cheese","decalcifier","dental care","dessert","detergent","dish cleaner","dishes",
"dog food","domestic eggs","female sanitary products","finished products","fish","flour",
"flower (seeds)","flower soil/fertilizer","frankfurter","frozen chicken","frozen dessert",
"frozen fish","frozen fruits","frozen meals","frozen potato products","frozen vegetables",
"fruit/vegetable juice","grapes","hair spray","ham","hamburger meat","hard cheese","herbs",
"honey","house keeping products","hygiene articles","ice cream","instant coffee","jam","ketchup",
"kitchen towels","kitchen utensil","koththu","light bulbs","liqueur","liquor","liquor (appetizer)",
"liver loaf","long life bakery product","make up remover","male cosmetics","margarine","mayonnaise",
"meat","meat spreads","misc. beverages","mustard","napkins","newspapers","nut snack","nuts/prunes",
"oil","onions","organic products","organic sausage","other vegetables","packaged fruit/vegetables",
"pasta","pastry","pet care","photo/film","pickled vegetables","pip fruit","popcorn","pork",
"potato products","potted plants","preservation products","processed cheese","prosecco","pudding powder",
"ready soups","red/blush wine","rice","roll products","rolls/buns","root vegetables","rubbing alcohol",
"rum","salad dressing","salt","salty snack","sauces","sausage","seasonal products","semi-finished bread",
"shopping bags","skin care","sliced cheese","snack products","soap","soda","soft cheese","softener",
"sound storage medium","soups","sparkling wine","specialty bar","specialty cheese","specialty chocolate",
"specialty fat","specialty vegetables","spices","spread cheese","sugar","sweet spreads","syrup","tea",
"tidbits","toilet cleaner","tropical fruit","turkey","vinegar","waffles","whipped/sour cream","whisky",
"white bread","white wine","whole milk","yogurt","zwieback"
            ];
            console.log('Available items loaded:', availableItems.length);
        }
    } catch (error) {
        console.error('Error fetching available items:', error);
    }
}

// Setup autocomplete
function setupAutocomplete() {
    const input = document.getElementById('itemInput');
    const autocompleteList = document.getElementById('autocompleteList');
    
    input.addEventListener('input', function(e) {
        const value = this.value.toLowerCase().trim();
        closeAllLists();
        
        if (!value) {
            return;
        }
        
        currentFocus = -1;
        
        // Filter matching items
        const matches = availableItems.filter(item => 
            item.toLowerCase().includes(value) && !cart.includes(item.toLowerCase())
        );
        
        if (matches.length === 0) {
            return;
        }
        
        // Show autocomplete list
        autocompleteList.classList.add('active');
        
        matches.slice(0, 10).forEach((item, index) => {
            const div = document.createElement('div');
            div.className = 'autocomplete-item';
            
            // Highlight matching text
            const regex = new RegExp(`(${escapeRegex(value)})`, 'gi');
            div.innerHTML = item.replace(regex, '<mark>$1</mark>');
            
            div.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                input.value = item;
                closeAllLists();
                addItem();
            });
            
            autocompleteList.appendChild(div);
        });
    });
    
    // Handle keyboard navigation
    input.addEventListener('keydown', function(e) {
        let items = autocompleteList.getElementsByClassName('autocomplete-item');
        
        if (e.keyCode === 40) { // Down arrow
            e.preventDefault();
            currentFocus++;
            addActive(items);
        } else if (e.keyCode === 38) { // Up arrow
            e.preventDefault();
            currentFocus--;
            addActive(items);
        } else if (e.keyCode === 13) { // Enter
            if (currentFocus > -1 && items[currentFocus]) {
                e.preventDefault();
                items[currentFocus].click();
            }
        } else if (e.keyCode === 27) { // Escape
            closeAllLists();
        }
    });
    
    // Close autocomplete when clicking outside
    document.addEventListener('click', function(e) {
        if (e.target !== input && !autocompleteList.contains(e.target)) {
            closeAllLists();
        }
    });
}

function addActive(items) {
    if (!items || items.length === 0) return;
    removeActive(items);
    
    if (currentFocus >= items.length) currentFocus = 0;
    if (currentFocus < 0) currentFocus = items.length - 1;
    
    items[currentFocus].classList.add('active');
    items[currentFocus].scrollIntoView({ block: 'nearest' });
}

function removeActive(items) {
    for (let item of items) {
        item.classList.remove('active');
    }
}

function closeAllLists() {
    const autocompleteList = document.getElementById('autocompleteList');
    autocompleteList.classList.remove('active');
    autocompleteList.innerHTML = '';
    currentFocus = -1;
}

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Load cart from localStorage
function loadCart() {
    const savedCart = localStorage.getItem('groceryCart');
    if (savedCart) {
        try {
            cart = JSON.parse(savedCart);
            console.log('Cart loaded from localStorage:', cart);
            updateCartDisplay();
            if (cart.length > 0) {
                updatePredictions();
            }
        } catch (e) {
            console.error('Error loading cart:', e);
            cart = [];
        }
    }
}

// Save cart to localStorage
function saveCart() {
    try {
        localStorage.setItem('groceryCart', JSON.stringify(cart));
        console.log('Cart saved to localStorage:', cart);
    } catch (e) {
        console.error('Error saving cart:', e);
    }
}

// Add item to cart
function addItem() {
    const input = document.getElementById('itemInput');
    const item = input.value.trim().toLowerCase();
    
    console.log('Adding item:', item);
    
    if (!item) {
        alert('Please enter an item name');
        return;
    }
    
    if (cart.includes(item)) {
        alert('Item already in cart!');
        input.value = '';
        closeAllLists();
        return;
    }
    
    // Add to cart
    cart.push(item);
    console.log('Cart after adding:', cart);
    
    // Clear input and close autocomplete
    input.value = '';
    closeAllLists();
    
    // Save and update display
    saveCart();
    updateCartDisplay();
    updatePredictions();
}

// Remove item from cart
window.removeItem = function(item) {
    console.log('Removing item:', item);
    cart = cart.filter(i => i !== item);
    console.log('Cart after removing:', cart);
    saveCart();
    updateCartDisplay();
    updatePredictions();
}

// Add recommendation to cart
window.addRecommendation = function(item) {
    console.log('Adding recommendation:', item);
    if (!cart.includes(item)) {
        cart.push(item);
        console.log('Cart after adding recommendation:', cart);
        saveCart();
        updateCartDisplay();
        updatePredictions();
    }
}

// Update cart display
function updateCartDisplay() {
    const cartItemsDiv = document.getElementById('cartItems');
    const cartCount = document.getElementById('cartCount');
    
    console.log('Updating cart display. Current cart:', cart);
    
    cartCount.textContent = cart.length;
    
    if (cart.length === 0) {
        cartItemsDiv.innerHTML = '<p class="empty-message">Your cart is empty. Add some items to get started!</p>';
    } else {
        const cartHTML = cart.map((item, index) => `
            <div class="cart-item" data-index="${index}">
                <span>${item}</span>
                <button class="remove-btn" onclick="removeItem('${item.replace(/'/g, "\\'")}')">×</button>
            </div>
        `).join('');
        
        cartItemsDiv.innerHTML = cartHTML;
        console.log('Cart HTML updated');
    }
}

// Update all predictions
async function updatePredictions() {
    console.log('Updating predictions for cart:', cart);
    
    if (cart.length === 0) {
        document.getElementById('recommendations').innerHTML = '<p class="empty-message">Add items to see recommendations</p>';
        document.getElementById('alternatives').innerHTML = '<p class="empty-message">No healthier alternatives found</p>';
        document.getElementById('recCount').textContent = '0';
        document.getElementById('altCount').textContent = '0';
        return;
    }
    
    try {
        // Show loading state
        document.getElementById('recommendations').innerHTML = '<p class="loading">Analyzing your cart</p>';
        document.getElementById('alternatives').innerHTML = '<p class="loading">Finding healthier options</p>';
        
        console.log('Sending cart to backend:', cart);
        
        // Fetch predictions
        const response = await fetch(`${API_URL}/update_cart`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ cart: cart })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Received predictions:', data);
        
        // Update recommendations
        displayRecommendations(data.recommendations || []);
        
        // Update alternatives
        displayAlternatives(data.alternatives || []);
        
    } catch (error) {
        console.error('Error updating predictions:', error);
        document.getElementById('recommendations').innerHTML = '<p class="empty-message">⚠️ Could not load recommendations. Make sure backend is running on port 5000.</p>';
        document.getElementById('alternatives').innerHTML = '<p class="empty-message">⚠️ Could not load alternatives.</p>';
        document.getElementById('recCount').textContent = '0';
        document.getElementById('altCount').textContent = '0';
    }
}

// Display recommendations
function displayRecommendations(recommendations) {
    const recommendationsDiv = document.getElementById('recommendations');
    const recCount = document.getElementById('recCount');
    
    console.log('Displaying recommendations:', recommendations);
    
    recCount.textContent = recommendations.length;
    
    if (recommendations.length === 0) {
        recommendationsDiv.innerHTML = '<p class="empty-message">No recommendations available for current cart</p>';
    } else {
        const recsHTML = recommendations.map(item => `
            <div class="recommendation-item">
                <span>${item}</span>
                <button class="add-btn" onclick="addRecommendation('${item.replace(/'/g, "\\'")}')">+</button>
            </div>
        `).join('');
        
        recommendationsDiv.innerHTML = recsHTML;
    }
}

// Display alternatives
function displayAlternatives(alternatives) {
    const alternativesDiv = document.getElementById('alternatives');
    const altCount = document.getElementById('altCount');
    
    console.log('Displaying alternatives:', alternatives);
    
    altCount.textContent = alternatives.length;
    
    if (alternatives.length === 0) {
        alternativesDiv.innerHTML = '<p class="empty-message">No healthier alternatives found for current cart</p>';
    } else {
        const altsHTML = alternatives.map(alt => `
            <div class="alternative-item">
                <div class="label">Instead of:</div>
                <div class="original">${alt.original}</div>
                <div class="try-label">Try:</div>
                <div class="alternative">${alt.alternative}</div>
            </div>
        `).join('');
        
        alternativesDiv.innerHTML = altsHTML;
    }
}

// Fetch expiry reminders
async function fetchExpiryReminders() {
    try {
        const response = await fetch(`${API_URL}/expiry_reminders`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Expiry reminders:', data);
        displayExpiryReminders(data.reminders || []);
        
    } catch (error) {
        console.error('Error fetching expiry reminders:', error);
        document.getElementById('expiry').innerHTML = '<p class="empty-message">⚠️ Could not load expiry reminders. Make sure backend is running.</p>';
        document.getElementById('expCount').textContent = '0';
    }
}

// Display expiry reminders
function displayExpiryReminders(reminders) {
    const expiryDiv = document.getElementById('expiry');
    const expCount = document.getElementById('expCount');
    
    expCount.textContent = reminders.length;
    
    if (reminders.length === 0) {
        expiryDiv.innerHTML = '<p class="empty-message">No items expiring soon ✓</p>';
    } else {
        const expiryHTML = reminders.map(reminder => {
            const urgentClass = reminder.days_until_expiry === 0 ? 'urgent' : 'warning';
            const expiryText = reminder.days_until_expiry === 0 
                ? '⚠️ Expires today!' 
                : `⏰ Expires in ${reminder.days_until_expiry} day${reminder.days_until_expiry > 1 ? 's' : ''}`;
            
            return `
                <div class="expiry-item ${urgentClass}">
                    <div class="item-name">${reminder.item}</div>
                    <div class="expiry-text">${expiryText}</div>
                </div>
            `;
        }).join('');
        
        expiryDiv.innerHTML = expiryHTML;
    }
}

// Refresh expiry reminders every 60 seconds
setInterval(fetchExpiryReminders, 60000);

// Log cart state every 5 seconds for debugging
setInterval(() => {
    console.log('Current cart state:', cart);
}, 5000);