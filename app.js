/* ================================================================
   FridgeMind — Complete Working Application
   ================================================================ */

/* --- State --- */
var inventory = [];
var groceryList = [];
var activeFilter = 'all';
var editingItemId = null;

/* --- LocalStorage --- */
function saveInventory() {
  localStorage.setItem('fridgemind_inventory', JSON.stringify(inventory));
}
function loadInventory() {
  try { inventory = JSON.parse(localStorage.getItem('fridgemind_inventory')) || []; }
  catch(e) { inventory = []; }
}
function saveGroceryList() {
  localStorage.setItem('fridgemind_grocery', JSON.stringify(groceryList));
}
function loadGroceryList() {
  try { groceryList = JSON.parse(localStorage.getItem('fridgemind_grocery')) || []; }
  catch(e) { groceryList = []; }
}

/* --- ID Generator --- */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* --- Expiry Estimation Rules --- */
function estimateExpiryDays(name, location) {
  var n = name.toLowerCase();
  var table = [
    { keys: ['chicken','poultry','turkey'], fridge:2, freezer:90, pantry:1 },
    { keys: ['beef','steak','ground beef','mince'], fridge:3, freezer:120, pantry:1 },
    { keys: ['pork','bacon','ham','sausage'], fridge:4, freezer:120, pantry:1 },
    { keys: ['fish','salmon','tuna','shrimp','seafood'], fridge:2, freezer:90, pantry:1 },
    { keys: ['milk'], fridge:7, freezer:90, pantry:1 },
    { keys: ['egg'], fridge:21, freezer:365, pantry:7 },
    { keys: ['cheese'], fridge:21, freezer:90, pantry:7 },
    { keys: ['yogurt'], fridge:14, freezer:60, pantry:1 },
    { keys: ['butter'], fridge:30, freezer:180, pantry:7 },
    { keys: ['cream'], fridge:14, freezer:60, pantry:1 },
    { keys: ['bread','loaf','bun','roll','tortilla'], fridge:14, freezer:90, pantry:7 },
    { keys: ['spinach','lettuce','kale','arugula','greens'], fridge:5, freezer:180, pantry:1 },
    { keys: ['apple'], fridge:21, freezer:180, pantry:7 },
    { keys: ['banana'], fridge:7, freezer:90, pantry:4 },
    { keys: ['berry','strawberry','blueberry','raspberry'], fridge:5, freezer:180, pantry:1 },
    { keys: ['tomato'], fridge:7, freezer:60, pantry:4 },
    { keys: ['carrot'], fridge:21, freezer:180, pantry:7 },
    { keys: ['broccoli','cauliflower'], fridge:7, freezer:180, pantry:1 },
    { keys: ['pepper','capsicum'], fridge:10, freezer:180, pantry:3 },
    { keys: ['cucumber','zucchini'], fridge:7, freezer:60, pantry:2 },
    { keys: ['mushroom'], fridge:7, freezer:180, pantry:1 },
    { keys: ['onion','garlic'], fridge:30, freezer:180, pantry:30 },
    { keys: ['potato','sweet potato'], fridge:21, freezer:90, pantry:14 },
    { keys: ['rice'], fridge:5, freezer:180, pantry:365 },
    { keys: ['pasta','noodle','spaghetti'], fridge:5, freezer:60, pantry:365 },
    { keys: ['tofu','tempeh'], fridge:5, freezer:90, pantry:1 },
    { keys: ['herb','basil','cilantro','parsley','mint','dill'], fridge:7, freezer:90, pantry:2 },
    { keys: ['lemon','lime','orange','citrus'], fridge:21, freezer:90, pantry:7 },
    { keys: ['avocado'], fridge:5, freezer:90, pantry:3 },
    { keys: ['grape'], fridge:14, freezer:90, pantry:2 },
    { keys: ['hummus','guacamole'], fridge:7, freezer:60, pantry:1 },
    { keys: ['juice','smoothie'], fridge:7, freezer:90, pantry:7 },
    { keys: ['leftovers','leftover'], fridge:4, freezer:90, pantry:1 },
    { keys: ['salt','sugar','flour','oil','vinegar','honey'], fridge:365, freezer:365, pantry:365 },
    { keys: ['cereal','oat','granola'], fridge:180, freezer:365, pantry:180 },
    { keys: ['coffee','tea'], fridge:180, freezer:365, pantry:180 },
  ];
  for (var i = 0; i < table.length; i++) {
    for (var j = 0; j < table[i].keys.length; j++) {
      if (n.indexOf(table[i].keys[j]) !== -1) {
        return table[i][location] || 7;
      }
    }
  }
  return 7;
}

function estimateExpiryDate(name, location) {
  var days = estimateExpiryDays(name, location);
  var d = new Date();
  d.setDate(d.getDate() + days);
  // Use local date parts to avoid timezone issues
  var yyyy = d.getFullYear();
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  return yyyy + '-' + mm + '-' + dd;
}

/* --- Expiry Helpers --- */
function getDaysUntilExpiry(expiryDate) {
  var today = new Date(); today.setHours(0,0,0,0);
  // Parse YYYY-MM-DD as local date (not UTC)
  var parts = expiryDate.split('-');
  var exp = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  exp.setHours(0,0,0,0);
  return Math.round((exp - today) / 86400000);
}

function getExpiryLabel(expiryDate) {
  var d = getDaysUntilExpiry(expiryDate);
  if (d < 0) return 'Expired';
  if (d === 0) return 'Expires today';
  if (d === 1) return 'Expires tomorrow';
  return 'Expires in ' + d + ' days';
}

function getExpiryStatus(expiryDate) {
  var d = getDaysUntilExpiry(expiryDate);
  if (d < 0) return 'expired';
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d <= 3) return 'soon';
  return 'fresh';
}

function getUrgencyClass(expiryDate) {
  var s = getExpiryStatus(expiryDate);
  if (s === 'expired') return 'urgency-expired';
  if (s === 'today' || s === 'tomorrow') return 'urgency-urgent';
  if (s === 'soon') return 'urgency-soon';
  return 'urgency-safe';
}

function getBadgeClass(expiryDate) {
  var s = getExpiryStatus(expiryDate);
  if (s === 'expired') return 'badge-expiry-expired';
  if (s === 'today' || s === 'tomorrow') return 'badge-expiry-urgent';
  if (s === 'soon') return 'badge-expiry-soon';
  return 'badge-expiry-safe';
}

function isExpiringSoon(expiryDate) {
  var d = getDaysUntilExpiry(expiryDate);
  return d >= 0 && d <= 5;
}

/* --- Location Helpers --- */
function locationLabel(loc) {
  if (loc === 'fridge') return '🧊 Fridge';
  if (loc === 'freezer') return '❄️ Freezer';
  if (loc === 'pantry') return '🗄️ Pantry';
  return loc;
}

/* --- Escape HTML --- */
function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* --- Toast --- */
var toastTimer = null;
function showToast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { t.classList.remove('show'); }, 2800);
}

/* ================================================================
   RENDERING
   ================================================================ */

function renderDashboard() {
  renderExpiringSoon();
  renderInventory();
  updateAISection();
}

function renderExpiringSoon() {
  var container = document.getElementById('expiring-list');
  var empty = document.getElementById('expiring-empty');
  var items = inventory.filter(function(item) {
    return getDaysUntilExpiry(item.expirationDate) <= 3;
  });
  items.sort(function(a, b) {
    return getDaysUntilExpiry(a.expirationDate) - getDaysUntilExpiry(b.expirationDate);
  });
  if (items.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  container.innerHTML = items.map(function(item) { return renderItemCard(item); }).join('');
}

function renderInventory() {
  var container = document.getElementById('inventory-list');
  var empty = document.getElementById('inventory-empty');
  var filtered = inventory;
  if (activeFilter !== 'all') {
    filtered = inventory.filter(function(i) { return i.location === activeFilter; });
  }
  filtered.sort(function(a, b) {
    return getDaysUntilExpiry(a.expirationDate) - getDaysUntilExpiry(b.expirationDate);
  });
  if (filtered.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  container.innerHTML = filtered.map(function(item) { return renderItemCard(item); }).join('');
}

function renderItemCard(item) {
  var urgency = getUrgencyClass(item.expirationDate);
  var badgeCls = getBadgeClass(item.expirationDate);
  var label = getExpiryLabel(item.expirationDate);
  var dietary = (item.dietaryNotes && item.dietaryNotes.length) ? item.dietaryNotes.join(' · ') : '';
  var showFreeze = item.location !== 'freezer';
  var estimateBadge = item.expiryEstimated ? ' <span class="badge badge-estimate">~estimate</span>' : '';

  var html = '<div class="item-card ' + urgency + '" data-id="' + item.id + '">';
  html += '<div class="card-top">';
  html += '<span class="card-name">' + escapeHtml(item.name) + '</span>';
  html += '<div class="card-badges">';
  html += '<span class="badge badge-location">' + locationLabel(item.location) + '</span>';
  html += '<span class="badge ' + badgeCls + '">' + label + '</span>';
  html += estimateBadge;
  html += '</div></div>';
  if (dietary) {
    html += '<div class="card-dietary">' + escapeHtml(dietary) + '</div>';
  }
  html += '<div class="card-actions">';
  html += '<button class="btn-card btn-use" onclick="useItem(\'' + item.id + '\')">✅ Use It</button>';
  if (showFreeze) {
    html += '<button class="btn-card btn-freeze" onclick="moveToFreezer(\'' + item.id + '\')">❄️ Move to Freezer</button>';
  }
  html += '<button class="btn-card btn-edit" onclick="openEditModal(\'' + item.id + '\')">✏️ Edit</button>';
  html += '<button class="btn-card btn-remove" onclick="removeItem(\'' + item.id + '\')">🗑️ Remove</button>';
  html += '</div></div>';
  return html;
}

/* ================================================================
   ITEM ACTIONS
   ================================================================ */

function useItem(id) {
  var item = inventory.find(function(i) { return i.id === id; });
  if (!item) return;
  inventory = inventory.filter(function(i) { return i.id !== id; });
  saveInventory();
  renderDashboard();
  showToast('✅ "' + item.name + '" marked as used!');
}

function moveToFreezer(id) {
  var item = inventory.find(function(i) { return i.id === id; });
  if (!item) return;
  item.location = 'freezer';
  var d = new Date();
  d.setDate(d.getDate() + 90);
  var yyyy = d.getFullYear();
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  item.expirationDate = yyyy + '-' + mm + '-' + dd;
  item.expiryEstimated = true;
  saveInventory();
  renderDashboard();
  showToast('❄️ "' + item.name + '" moved to freezer. Good for ~90 days!');
}

function removeItem(id) {
  var item = inventory.find(function(i) { return i.id === id; });
  if (!item) return;
  inventory = inventory.filter(function(i) { return i.id !== id; });
  saveInventory();
  renderDashboard();
  showToast('🗑️ "' + item.name + '" removed.');
}

/* ================================================================
   ADD ITEM MODAL
   ================================================================ */

function openAddModal() {
  document.getElementById('add-item-form').reset();
  document.getElementById('item-name-error').textContent = '';
  document.getElementById('item-name').classList.remove('error');
  document.querySelectorAll('#dietary-tags .tag').forEach(function(t) { t.classList.remove('active'); });
  document.getElementById('modal-add').style.display = 'flex';
  setTimeout(function() { document.getElementById('item-name').focus(); }, 100);
}

function closeAddModal() {
  document.getElementById('modal-add').style.display = 'none';
}

function handleAddItem(e) {
  e.preventDefault();
  var nameInput = document.getElementById('item-name');
  var name = nameInput.value.trim();
  if (!name) {
    nameInput.classList.add('error');
    document.getElementById('item-name-error').textContent = 'Please enter an item name.';
    nameInput.focus();
    return;
  }
  nameInput.classList.remove('error');
  document.getElementById('item-name-error').textContent = '';

  var location = document.getElementById('item-location').value;
  var expiryInput = document.getElementById('item-expiry').value;
  var expiryEstimated = !expiryInput;
  var expirationDate = expiryInput || estimateExpiryDate(name, location);

  var activeTags = [];
  document.querySelectorAll('#dietary-tags .tag.active').forEach(function(t) { activeTags.push(t.dataset.value); });
  var customNote = document.getElementById('item-dietary-custom').value.trim();
  var dietaryNotes = customNote ? activeTags.concat([customNote]) : activeTags;

  var item = {
    id: generateId(),
    name: name,
    location: location,
    expirationDate: expirationDate,
    expiryEstimated: expiryEstimated,
    dietaryNotes: dietaryNotes,
    addedDate: new Date().toISOString().split('T')[0]
  };
  inventory.push(item);
  saveInventory();
  closeAddModal();
  renderDashboard();
  showToast('✅ "' + name + '" added to inventory!');
}

/* ================================================================
   EDIT ITEM MODAL
   ================================================================ */

function openEditModal(id) {
  var item = inventory.find(function(i) { return i.id === id; });
  if (!item) return;
  editingItemId = id;
  document.getElementById('edit-item-id').value = id;
  document.getElementById('edit-item-name').value = item.name;
  document.getElementById('edit-item-location').value = item.location;
  document.getElementById('edit-item-expiry').value = item.expirationDate;
  document.getElementById('edit-item-name-error').textContent = '';
  document.querySelectorAll('#edit-dietary-tags .tag').forEach(function(t) {
    t.classList.toggle('active', item.dietaryNotes && item.dietaryNotes.indexOf(t.dataset.value) !== -1);
  });
  var knownTags = ['vegetarian','vegan','gluten-free','dairy-free','nut-allergy'];
  var customNotes = (item.dietaryNotes || []).filter(function(n) { return knownTags.indexOf(n) === -1; });
  document.getElementById('edit-item-dietary-custom').value = customNotes.join(', ');
  document.getElementById('modal-edit').style.display = 'flex';
  setTimeout(function() { document.getElementById('edit-item-name').focus(); }, 100);
}

function closeEditModal() {
  document.getElementById('modal-edit').style.display = 'none';
  editingItemId = null;
}

function handleEditItem(e) {
  e.preventDefault();
  var nameInput = document.getElementById('edit-item-name');
  var name = nameInput.value.trim();
  if (!name) {
    nameInput.classList.add('error');
    document.getElementById('edit-item-name-error').textContent = 'Please enter an item name.';
    return;
  }
  var item = inventory.find(function(i) { return i.id === editingItemId; });
  if (!item) return;
  item.name = name;
  item.location = document.getElementById('edit-item-location').value;
  var expiryInput = document.getElementById('edit-item-expiry').value;
  if (expiryInput) {
    item.expirationDate = expiryInput;
    item.expiryEstimated = false;
  } else {
    item.expirationDate = estimateExpiryDate(name, item.location);
    item.expiryEstimated = true;
  }
  var activeTags = [];
  document.querySelectorAll('#edit-dietary-tags .tag.active').forEach(function(t) { activeTags.push(t.dataset.value); });
  var customNote = document.getElementById('edit-item-dietary-custom').value.trim();
  item.dietaryNotes = customNote ? activeTags.concat([customNote]) : activeTags;
  saveInventory();
  closeEditModal();
  renderDashboard();
  showToast('✏️ "' + name + '" updated!');
}

/* ================================================================
   AI SECTION
   ================================================================ */

function updateAISection() {
  var hint = document.getElementById('ai-hint');
  var buttons = document.getElementById('ai-buttons');
  var output = document.getElementById('ai-output');
  var expiring = inventory.filter(function(i) { return isExpiringSoon(i.expirationDate); });
  if (expiring.length === 0) {
    hint.textContent = 'Add items to get AI-powered suggestions.';
    hint.style.display = 'block';
    buttons.style.display = 'none';
    output.style.display = 'none';
  } else {
    hint.textContent = expiring.length + ' item' + (expiring.length > 1 ? 's' : '') + ' expiring soon — get suggestions below.';
    hint.style.display = 'block';
    buttons.style.display = 'flex';
  }
}

function handleRecipeSuggestions() {
  var expiring = inventory.filter(function(i) { return isExpiringSoon(i.expirationDate); });
  if (expiring.length === 0) { showToast('No expiring items to suggest recipes for.'); return; }
  var allDietary = [];
  expiring.forEach(function(i) {
    (i.dietaryNotes || []).forEach(function(n) { if (allDietary.indexOf(n) === -1) allDietary.push(n); });
  });
  var modal = document.getElementById('modal-recipe');
  var output = document.getElementById('recipe-output');
  output.innerHTML = '<div class="ai-loading"><div class="spinner"></div> Generating recipe ideas…</div>';
  modal.style.display = 'flex';
  // Use mock recipes (from ai.js or inline)
  var recipes = mockRecipes(expiring, allDietary);
  output.innerHTML = recipes.map(function(r) { return renderRecipeCard(r); }).join('');
}

function renderRecipeCard(recipe) {
  var steps = (recipe.steps || []).map(function(s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('');
  var ingredients = (recipe.ingredients || []).map(function(i) { return escapeHtml(i); }).join(', ');
  var warning = recipe.warning ? '<div class="recipe-warning">⚠️ ' + escapeHtml(recipe.warning) + '</div>' : '';
  var html = '<div class="recipe-card">';
  html += '<div class="recipe-name">' + escapeHtml(recipe.name) + '</div>';
  html += '<div class="recipe-meta">';
  if (recipe.time) html += '<span class="recipe-meta-item">⏱️ ' + escapeHtml(recipe.time) + '</span>';
  html += '</div>';
  html += '<div class="recipe-ingredients"><strong>Ingredients:</strong> ' + ingredients + '</div>';
  html += '<ol class="recipe-steps">' + steps + '</ol>';
  html += warning;
  html += '</div>';
  return html;
}

function handleFoodSavingTips() {
  var expiring = inventory.filter(function(i) { return isExpiringSoon(i.expirationDate); });
  if (expiring.length === 0) { showToast('No expiring items to give tips for.'); return; }
  var output = document.getElementById('ai-output');
  output.style.display = 'block';
  var tips = mockTips(expiring);
  output.innerHTML = tips.map(function(tip) { return '<div class="tip-card">' + escapeHtml(tip) + '</div>'; }).join('');
}

/* ================================================================
   MOCK AI (no external API)
   ================================================================ */

function mockRecipes(items, dietaryNotes) {
  var names = items.map(function(i) { return i.name.toLowerCase(); });
  var hasDairy = dietaryNotes.indexOf('dairy-free') !== -1;
  var isVegan = dietaryNotes.indexOf('vegan') !== -1 || dietaryNotes.indexOf('vegetarian') !== -1;

  var all = [
    { req:['chicken','spinach'], name:'Chicken & Spinach Sauté', ingredients:['Chicken breast','Spinach','Garlic','Olive oil','Lemon'], steps:['Season chicken with salt and pepper.','Cook chicken in olive oil 6 min per side.','Remove chicken, add garlic to pan.','Wilt spinach for 2 min.','Serve spinach under sliced chicken with lemon.'], time:'25 min', warning:null },
    { req:['chicken','egg'], name:'Chicken Fried Rice', ingredients:['Chicken','Eggs','Cooked rice','Soy sauce','Green onions'], steps:['Dice chicken and cook in a hot wok.','Push aside, scramble eggs.','Add cold rice and stir-fry together.','Season with soy sauce.','Top with green onions.'], time:'20 min', warning:null },
    { req:['chicken'], name:'Quick Chicken Stir-Fry', ingredients:['Chicken breast','Soy sauce','Garlic','Ginger','Vegetables'], steps:['Slice chicken into strips.','Heat oil over high heat.','Cook chicken 4-5 min.','Add garlic, ginger, vegetables.','Toss with soy sauce, serve over rice.'], time:'20 min', warning:null },
    { req:['spinach','egg'], name:'Spinach Omelette', ingredients:['Eggs','Spinach','Garlic','Olive oil','Salt & pepper'], steps:['Whisk 3 eggs with salt and pepper.','Sauté spinach with garlic 1 min.','Pour eggs over spinach.','Cook on low until set.','Fold and serve.'], time:'10 min', warning:null },
    { req:['spinach'], name:'Spinach & Garlic Pasta', ingredients:['Spinach','Pasta','Garlic','Olive oil','Parmesan'], steps:['Cook pasta per package.','Sauté garlic in olive oil.','Add spinach, wilt 2 min.','Toss with pasta.','Top with parmesan.'], time:'15 min', warning: hasDairy ? 'Skip parmesan for dairy-free.' : null },
    { req:['egg'], name:'Scrambled Eggs with Toast', ingredients:['Eggs','Butter','Salt','Bread'], steps:['Whisk eggs.','Heat butter in pan.','Stir eggs gently on low.','Remove while slightly wet.','Serve on toast.'], time:'8 min', warning: hasDairy ? 'Use olive oil instead of butter.' : null },
    { req:['bread'], name:'French Toast', ingredients:['Bread','Eggs','Milk','Cinnamon','Maple syrup'], steps:['Whisk eggs with milk and cinnamon.','Dip bread slices.','Cook 2 min per side.','Serve with maple syrup.'], time:'12 min', warning: hasDairy ? 'Use plant milk.' : null },
    { req:['tomato'], name:'Quick Tomato Bruschetta', ingredients:['Tomatoes','Bread','Garlic','Basil','Olive oil'], steps:['Dice tomatoes, mix with garlic and basil.','Toast bread slices.','Top with tomato mixture.','Drizzle olive oil.'], time:'10 min', warning:null },
    { req:['banana'], name:'Banana Pancakes', ingredients:['Bananas','Eggs','Flour','Baking powder'], steps:['Mash bananas.','Mix with eggs, flour, baking powder.','Cook small pancakes 2 min per side.','Serve with honey or fruit.'], time:'15 min', warning:null },
    { req:[], name:'Simple Veggie Bowl', ingredients:['Any vegetables','Olive oil','Garlic','Lemon','Rice'], steps:['Cook rice.','Roast or sauté vegetables.','Season with garlic, salt, pepper.','Drizzle lemon juice.','Serve over rice.'], time:'25 min', warning:null },
  ];

  var scored = all.filter(function(r) {
    if (isVegan && r.name.toLowerCase().indexOf('chicken') !== -1) return false;
    return true;
  }).map(function(r) {
    var hits = r.req.filter(function(req) {
      return names.some(function(n) { return n.indexOf(req) !== -1; });
    }).length;
    return { recipe: r, score: hits };
  }).sort(function(a, b) { return b.score - a.score; });

  var results = [];
  var seen = {};
  for (var i = 0; i < scored.length && results.length < 3; i++) {
    if (!seen[scored[i].recipe.name]) {
      seen[scored[i].recipe.name] = true;
      results.push(scored[i].recipe);
    }
  }
  return results;
}

function mockTips(items) {
  return items.map(function(item) {
    var n = item.name.toLowerCase();
    var loc = item.location;
    var label = getExpiryLabel(item.expirationDate).toLowerCase();
    if (n.indexOf('chicken') !== -1 || n.indexOf('beef') !== -1 || n.indexOf('pork') !== -1 || n.indexOf('fish') !== -1 || n.indexOf('meat') !== -1) {
      if (loc === 'fridge') return '🐔 Your ' + item.name + ' ' + label + '. Freeze it today if you won\'t cook it — keeps up to 3 months frozen.';
      return '🐔 Your ' + item.name + ' is frozen. Thaw in the fridge overnight before cooking.';
    }
    if (n.indexOf('spinach') !== -1 || n.indexOf('lettuce') !== -1 || n.indexOf('kale') !== -1 || n.indexOf('greens') !== -1)
      return '🥬 Your ' + item.name + ' is wilting. Use it in eggs, soup, pasta, or smoothies before it goes bad.';
    if (n.indexOf('egg') !== -1)
      return '🥚 Eggs last longer than you think! Float test: fresh eggs sink, bad ones float. Use in omelettes or baking.';
    if (n.indexOf('bread') !== -1)
      return '🍞 Your ' + item.name + ' ' + label + '. Freeze slices and toast later — tastes just as good!';
    if (n.indexOf('milk') !== -1)
      return '🥛 Your ' + item.name + ' ' + label + '. Use in oatmeal, smoothies, or baking. You can freeze milk in portions.';
    if (n.indexOf('banana') !== -1)
      return '🍌 Overripe bananas are perfect for banana bread or smoothies. Peel and freeze for later.';
    if (n.indexOf('tomato') !== -1)
      return '🍅 Your ' + item.name + ' ' + label + '. Roast or blend into sauce and freeze in portions.';
    if (n.indexOf('berry') !== -1 || n.indexOf('strawberry') !== -1 || n.indexOf('blueberry') !== -1)
      return '🍓 Your ' + item.name + ' ' + label + '. Freeze on a tray then bag — perfect for smoothies.';
    if (n.indexOf('cheese') !== -1)
      return '🧀 Your ' + item.name + ' ' + label + '. Hard cheeses freeze well. Use soft cheeses in pasta or pizza.';
    if (n.indexOf('yogurt') !== -1)
      return '🥣 Your ' + item.name + ' ' + label + '. Use in smoothies, dressings, or marinades.';
    if (n.indexOf('avocado') !== -1)
      return '🥑 Your ' + item.name + ' ' + label + '. Mash and freeze with lemon juice, or make guacamole today.';
    if (n.indexOf('herb') !== -1 || n.indexOf('basil') !== -1 || n.indexOf('cilantro') !== -1 || n.indexOf('parsley') !== -1)
      return '🌿 Your ' + item.name + ' is going fast. Blend with olive oil and freeze in ice cube trays.';
    return '⏰ Your ' + item.name + ' ' + label + '. Use it in a meal today or freeze it to extend its life.';
  });
}

/* ================================================================
   GROCERY LIST
   ================================================================ */

function renderGroceryList() {
  var container = document.getElementById('grocery-list');
  var empty = document.getElementById('grocery-empty');
  var actions = document.getElementById('grocery-actions');
  if (groceryList.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    actions.style.display = 'none';
    return;
  }
  empty.style.display = 'none';
  actions.style.display = 'flex';
  container.innerHTML = groceryList.map(function(item) {
    var checkedClass = item.bought ? 'checked' : '';
    var html = '<div class="grocery-item ' + checkedClass + '" data-id="' + item.id + '">';
    html += '<button class="grocery-checkbox ' + checkedClass + '" onclick="toggleGroceryItem(\'' + item.id + '\')" aria-label="' + (item.bought ? 'Uncheck' : 'Check') + ' ' + escapeHtml(item.name) + '">';
    html += item.bought ? '✓' : '';
    html += '</button>';
    html += '<span class="grocery-name">' + escapeHtml(item.name) + '</span>';
    html += '<span class="grocery-location-badge">' + locationLabel(item.location) + '</span>';
    html += '<button class="grocery-remove" onclick="removeGroceryItem(\'' + item.id + '\')" aria-label="Remove ' + escapeHtml(item.name) + '">✕</button>';
    html += '</div>';
    return html;
  }).join('');
}

function addGroceryItem() {
  var input = document.getElementById('grocery-input');
  var locationSelect = document.getElementById('grocery-location');
  var name = input.value.trim();
  if (!name) { input.focus(); return; }
  var item = {
    id: generateId(),
    name: name,
    location: locationSelect.value,
    bought: false
  };
  groceryList.push(item);
  saveGroceryList();
  input.value = '';
  input.focus();
  renderGroceryList();
}

function toggleGroceryItem(id) {
  var item = groceryList.find(function(i) { return i.id === id; });
  if (!item) return;

  if (!item.bought) {
    // Check off: move to inventory immediately
    item.bought = true;
    var invItem = {
      id: generateId(),
      name: item.name,
      location: item.location,
      expirationDate: estimateExpiryDate(item.name, item.location),
      expiryEstimated: true,
      dietaryNotes: [],
      addedDate: new Date().toISOString().split('T')[0]
    };
    inventory.push(invItem);
    // Remove from grocery list
    groceryList = groceryList.filter(function(i) { return i.id !== id; });
    saveInventory();
    saveGroceryList();
    renderGroceryList();
    renderDashboard();
    showToast('✅ "' + item.name + '" added to inventory!');
  } else {
    // Uncheck (shouldn't normally happen since we remove, but handle it)
    item.bought = false;
    saveGroceryList();
    renderGroceryList();
  }
}

function removeGroceryItem(id) {
  groceryList = groceryList.filter(function(i) { return i.id !== id; });
  saveGroceryList();
  renderGroceryList();
}

function checkoutGroceryItems() {
  var checked = groceryList.filter(function(i) { return i.bought; });
  if (checked.length === 0) { showToast('Check off some items first!'); return; }
  var added = 0;
  checked.forEach(function(gi) {
    inventory.push({
      id: generateId(),
      name: gi.name,
      location: gi.location,
      expirationDate: estimateExpiryDate(gi.name, gi.location),
      expiryEstimated: true,
      dietaryNotes: [],
      addedDate: new Date().toISOString().split('T')[0]
    });
    added++;
  });
  groceryList = groceryList.filter(function(i) { return !i.bought; });
  saveInventory();
  saveGroceryList();
  renderGroceryList();
  renderDashboard();
  showToast('✅ ' + added + ' item' + (added > 1 ? 's' : '') + ' added to inventory!');
}

function clearCheckedGroceryItems() {
  groceryList = groceryList.filter(function(i) { return !i.bought; });
  saveGroceryList();
  renderGroceryList();
  showToast('Cleared checked items.');
}

/* ================================================================
   NAVIGATION
   ================================================================ */

function navigateTo(pageId) {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
  document.getElementById('page-' + pageId).classList.add('active');
  document.querySelector('.nav-item[data-page="' + pageId + '"]').classList.add('active');
  if (pageId === 'dashboard') renderDashboard();
  if (pageId === 'grocery') renderGroceryList();
}

/* ================================================================
   EVENT LISTENERS — DOMContentLoaded
   ================================================================ */

document.addEventListener('DOMContentLoaded', function() {
  loadInventory();
  loadGroceryList();
  renderDashboard();

  // Navigation
  document.querySelectorAll('.nav-item').forEach(function(btn) {
    btn.addEventListener('click', function() { navigateTo(btn.dataset.page); });
  });

  // Filter Tabs
  document.querySelectorAll('.tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.tab').forEach(function(t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      activeFilter = tab.dataset.filter;
      renderInventory();
    });
  });

  // Add Item Modal
  document.getElementById('btn-open-add').addEventListener('click', openAddModal);
  document.getElementById('btn-close-modal').addEventListener('click', closeAddModal);
  document.getElementById('btn-cancel-modal').addEventListener('click', closeAddModal);
  document.getElementById('add-item-form').addEventListener('submit', handleAddItem);
  document.getElementById('modal-add').addEventListener('click', function(e) {
    if (e.target === document.getElementById('modal-add')) closeAddModal();
  });

  // Edit Item Modal
  document.getElementById('btn-close-edit-modal').addEventListener('click', closeEditModal);
  document.getElementById('btn-cancel-edit-modal').addEventListener('click', closeEditModal);
  document.getElementById('edit-item-form').addEventListener('submit', handleEditItem);
  document.getElementById('modal-edit').addEventListener('click', function(e) {
    if (e.target === document.getElementById('modal-edit')) closeEditModal();
  });

  // Recipe Modal
  document.getElementById('btn-close-recipe-modal').addEventListener('click', function() {
    document.getElementById('modal-recipe').style.display = 'none';
  });
  document.getElementById('modal-recipe').addEventListener('click', function(e) {
    if (e.target === document.getElementById('modal-recipe')) {
      document.getElementById('modal-recipe').style.display = 'none';
    }
  });

  // Dietary Tag Toggles
  document.querySelectorAll('#dietary-tags .tag').forEach(function(tag) {
    tag.addEventListener('click', function() { tag.classList.toggle('active'); });
  });
  document.querySelectorAll('#edit-dietary-tags .tag').forEach(function(tag) {
    tag.addEventListener('click', function() { tag.classList.toggle('active'); });
  });

  // AI Buttons
  document.getElementById('btn-recipes').addEventListener('click', handleRecipeSuggestions);
  document.getElementById('btn-save-tips').addEventListener('click', handleFoodSavingTips);

  // Grocery List
  document.getElementById('btn-add-grocery').addEventListener('click', addGroceryItem);
  document.getElementById('grocery-input').addEventListener('keydown', function(e) {
    if (e.key === 'Enter') addGroceryItem();
  });
  document.getElementById('btn-checkout').addEventListener('click', checkoutGroceryItems);
  document.getElementById('btn-clear-checked').addEventListener('click', clearCheckedGroceryItems);

  // Escape key closes modals
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeAddModal();
      closeEditModal();
      document.getElementById('modal-recipe').style.display = 'none';
    }
  });
});
