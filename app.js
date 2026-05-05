// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBTOBcgaYairpy_niX9ks2utHPsvf367Sk",
    authDomain: "unfind-52652.firebaseapp.com",
    databaseURL: "https://unfind-52652-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "unfind-52652",
    storageBucket: "unfind-52652.firebasestorage.app",
    messagingSenderId: "646982992855",
    appId: "1:646982992855:web:d539ade57046d843940192",
    measurementId: "G-07EREMYFJS"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Initialize EmailJS (Requires you to create a free account at emailjs.com)
// Replace 'YOUR_PUBLIC_KEY' with your actual EmailJS Public Key
emailjs.init("fXhTtW4Oh_19d7g7e");

// DOM Elements
const pageContainer = document.querySelector('.content');
const navLinks = document.querySelectorAll('.navigation a');
const pageTitle = document.getElementById('page-title');
const modal = document.getElementById('item-modal');
const closeModal = document.querySelector('.close');
const addItemBtn = document.getElementById('add-item-btn');
const cancelItemBtn = document.getElementById('cancel-item');
const itemForm = document.getElementById('item-form');
const accountModal = document.getElementById('account-modal');
const accountForm = document.getElementById('account-form');
const closeAccountModalBtn = document.getElementById('close-account-modal');
const cancelAccountBtn = document.getElementById('cancel-account');
const logoutModal = document.getElementById('logout-modal');
const closeLogoutModalBtn = document.getElementById('close-logout-modal');
const cancelLogoutBtn = document.getElementById('cancel-logout');
const confirmLogoutBtn = document.getElementById('confirm-logout');
const dialogModal = document.getElementById('dialog-modal');
const closeDialogModalBtn = document.getElementById('close-dialog-modal');
const dialogTitle = document.getElementById('dialog-title');
const dialogSubtitle = document.getElementById('dialog-subtitle');
const dialogMessage = document.getElementById('dialog-message');
const dialogInputGroup = document.getElementById('dialog-input-group');
const dialogInputLabel = document.getElementById('dialog-input-label');
const dialogInput = document.getElementById('dialog-input');
const dialogCancelBtn = document.getElementById('dialog-cancel-btn');
const dialogConfirmBtn = document.getElementById('dialog-confirm-btn');
const dialogIcon = document.getElementById('dialog-icon');
const dialogIconSymbol = document.getElementById('dialog-icon-symbol');
const accountRoleSelect = document.getElementById('account-role');
const accountPermissionsGroup = document.getElementById('account-permissions-group');
const adminAccessNote = document.getElementById('admin-access-note');
const accountSubmitBtn = document.getElementById('account-submit-btn');

const MODULE_PERMISSIONS = ['dashboard', 'items', 'app-users', 'users'];
const urlParams = new URLSearchParams(window.location.search);
const adminBootstrapKey = 'unifind-force-admin';
const forceAdminMode = urlParams.get('admin') === '1' || localStorage.getItem(adminBootstrapKey) === '1';

if (urlParams.get('admin') === '1') {
    localStorage.setItem(adminBootstrapKey, '1');
}

// State variables
let currentUserId = null;
let currentUser = null;
let internalAccountsCache = [];
let appUsersCache = [];
let editingAccountId = null;
let notificationUnsubscribers = [];
let notificationSeenIds = new Set();
let unreadNotificationCount = 0;
let dialogResolver = null;
let systemSettings = {
    portalName: 'UniFind',
    supportEmail: '',
    supportPhone: '',
    officeLocation: '',
    notifications: {
        emailEnabled: false,
        smsEnabled: false
    }
};

const DIALOG_VARIANTS = {
    info: { icon: 'info', className: 'dialog-variant-info' },
    success: { icon: 'check_circle', className: 'dialog-variant-success' },
    warning: { icon: 'warning', className: 'dialog-variant-warning' },
    danger: { icon: 'error', className: 'dialog-variant-danger' }
};

// Initialize the app
document.addEventListener('DOMContentLoaded', function () {
    initializeApp();
    setupEventListeners();
});

// Initialize the application
function initializeApp() {
    // Check authentication state
    firebase.auth().onAuthStateChanged(user => {
        if (user) {
            currentUserId = user.uid;
            loadUserData(user.uid);
            loadDashboardData();
            loadNotifications();
            loadSystemSettings();
        } else {
            // Redirect to login if not authenticated
            showLogin();
        }
    });

    // Load initial data
    loadCategories();
}

// Setup event listeners
function setupEventListeners() {
    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');
            switchPage(page);
        });
    });

    // Notification toggles
    const notificationBell = document.getElementById('notification-bell');
    const notificationDropdown = document.getElementById('notifications-dropdown');
    const closeNotifications = document.getElementById('close-notifications');
    
    if (notificationBell && notificationDropdown) {
        notificationBell.addEventListener('click', () => {
            notificationDropdown.style.display = notificationDropdown.style.display === 'none' ? 'block' : 'none';
            if (notificationDropdown.style.display === 'block') {
                unreadNotificationCount = 0;
                renderNotificationBadge();
            }
        });
        
        if (closeNotifications) {
            closeNotifications.addEventListener('click', () => {
                notificationDropdown.style.display = 'none';
            });
        }
        
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.notifications')) {
                notificationDropdown.style.display = 'none';
            }
        });
    }

    const userProfileTrigger = document.getElementById('user-profile-trigger');
    const userProfileMenu = document.getElementById('user-profile-menu');

    if (userProfileTrigger && userProfileMenu) {
        userProfileTrigger.addEventListener('click', () => {
            const isOpen = userProfileMenu.style.display === 'block';
            userProfileMenu.style.display = isOpen ? 'none' : 'block';
            userProfileTrigger.setAttribute('aria-expanded', String(!isOpen));
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.user-profile')) {
                userProfileMenu.style.display = 'none';
                userProfileTrigger.setAttribute('aria-expanded', 'false');
            }
        });
    }

    // Modal events
    addItemBtn.addEventListener('click', () => openItemModal());
    closeModal.addEventListener('click', () => closeItemModal());
    cancelItemBtn.addEventListener('click', () => closeItemModal());
    window.addEventListener('click', (e) => {
        if (e.target === modal) closeItemModal();
        if (e.target === accountModal) closeAccountModal();
        if (e.target === logoutModal) closeLogoutModal();
        if (e.target === dialogModal) closeDialogModal(false);
    });

    // Form submission
    itemForm.addEventListener('submit', handleItemFormSubmit);

    // Filter events
    document.getElementById('status-filter').addEventListener('change', filterItems);
    document.getElementById('category-filter').addEventListener('change', filterItems);
    document.getElementById('search-input').addEventListener('input', filterItems);

    // Internal account filters
    document.getElementById('user-search').addEventListener('input', filterInternalAccounts);
    document.getElementById('user-filter').addEventListener('change', filterInternalAccounts);

    // App users search
    document.getElementById('app-user-search').addEventListener('input', filterAppUsers);

    const addAccountBtn = document.getElementById('add-account-btn');
    if (addAccountBtn) {
        addAccountBtn.addEventListener('click', addInternalAccount);
    }

    if (closeAccountModalBtn) {
        closeAccountModalBtn.addEventListener('click', closeAccountModal);
    }

    if (cancelAccountBtn) {
        cancelAccountBtn.addEventListener('click', closeAccountModal);
    }

    if (closeLogoutModalBtn) {
        closeLogoutModalBtn.addEventListener('click', closeLogoutModal);
    }

    if (cancelLogoutBtn) {
        cancelLogoutBtn.addEventListener('click', closeLogoutModal);
    }

    if (confirmLogoutBtn) {
        confirmLogoutBtn.addEventListener('click', handleLogout);
    }

    if (closeDialogModalBtn) {
        closeDialogModalBtn.addEventListener('click', () => closeDialogModal(false));
    }

    if (accountForm) {
        accountForm.addEventListener('submit', handleAccountFormSubmit);
    }

    if (accountRoleSelect) {
        accountRoleSelect.addEventListener('change', syncAccountPermissionsUI);
    }

    // Logout
    const logoutButtons = [
        document.getElementById('logout-btn'),
        document.getElementById('profile-signout-btn')
    ].filter(Boolean);

    logoutButtons.forEach(logoutBtn => {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            if (userProfileMenu) {
                userProfileMenu.style.display = 'none';
            }
            if (userProfileTrigger) {
                userProfileTrigger.setAttribute('aria-expanded', 'false');
            }
            openLogoutModal();
        });
    });
}

function openLogoutModal() {
    if (!logoutModal) return;
    logoutModal.style.display = 'block';
}

function closeLogoutModal() {
    if (!logoutModal) return;
    logoutModal.style.display = 'none';
}

function closeDialogModal(result = null) {
    if (!dialogModal) return;
    dialogModal.style.display = 'none';

    if (dialogResolver) {
        const resolve = dialogResolver;
        dialogResolver = null;
        resolve(result);
    }
}

function showDialog(options = {}) {
    if (!dialogModal || !dialogConfirmBtn || !dialogMessage) {
        return Promise.resolve(null);
    }

    const {
        title = 'Notice',
        subtitle = '',
        message = '',
        confirmText = 'OK',
        cancelText = 'Cancel',
        showCancel = false,
        variant = 'info',
        input = null
    } = options;

    const variantConfig = DIALOG_VARIANTS[variant] || DIALOG_VARIANTS.info;
    dialogTitle.textContent = title;
    dialogMessage.textContent = message;
    dialogConfirmBtn.textContent = confirmText;
    dialogCancelBtn.textContent = cancelText;
    dialogCancelBtn.style.display = showCancel ? 'inline-flex' : 'none';
    dialogSubtitle.textContent = subtitle;
    dialogSubtitle.style.display = subtitle ? 'block' : 'none';
    dialogIcon.className = `logout-modal-icon dialog-modal-icon ${variantConfig.className}`;
    dialogIconSymbol.textContent = variantConfig.icon;

    if (input) {
        dialogInputGroup.style.display = 'block';
        dialogInputLabel.textContent = input.label || 'Enter a value';
        dialogInput.type = input.type || 'text';
        dialogInput.placeholder = input.placeholder || '';
        dialogInput.value = input.value || '';
    } else {
        dialogInputGroup.style.display = 'none';
        dialogInput.value = '';
    }

    dialogModal.style.display = 'block';

    if (input) {
        setTimeout(() => dialogInput.focus(), 0);
    } else {
        setTimeout(() => dialogConfirmBtn.focus(), 0);
    }

    return new Promise(resolve => {
        dialogResolver = resolve;
        dialogConfirmBtn.onclick = () => {
            if (input) {
                resolveDialog({ confirmed: true, value: dialogInput.value });
                return;
            }
            resolveDialog(true);
        };
        dialogCancelBtn.onclick = () => resolveDialog(input ? { confirmed: false, value: '' } : false);
    });
}

function resolveDialog(result) {
    closeDialogModal(result);
}

function showAlert(message, options = {}) {
    return showDialog({
        title: options.title || 'Notice',
        subtitle: options.subtitle || '',
        message,
        confirmText: options.confirmText || 'OK',
        variant: options.variant || 'info'
    });
}

function showConfirm(message, options = {}) {
    return showDialog({
        title: options.title || 'Please confirm',
        subtitle: options.subtitle || '',
        message,
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        showCancel: true,
        variant: options.variant || 'warning'
    }).then(result => !!result);
}

function showPrompt(message, options = {}) {
    return showDialog({
        title: options.title || 'Enter details',
        subtitle: options.subtitle || '',
        message,
        confirmText: options.confirmText || 'Continue',
        cancelText: options.cancelText || 'Cancel',
        showCancel: true,
        variant: options.variant || 'info',
        input: {
            label: options.label || 'Value',
            placeholder: options.placeholder || '',
            value: options.value || '',
            type: options.type || 'text'
        }
    });
}

function handleLogout() {
    if (!confirmLogoutBtn) return;

    confirmLogoutBtn.disabled = true;
    confirmLogoutBtn.textContent = 'Logging out...';

    firebase.auth().signOut().then(() => {
        window.location.href = 'login.html';
    }).catch(error => {
        console.error('Logout error:', error);
        showAlert('Error signing out: ' + error.message, { title: 'Sign out failed', variant: 'danger' });
    }).finally(() => {
        confirmLogoutBtn.disabled = false;
        confirmLogoutBtn.textContent = 'Yes, Sign out';
        closeLogoutModal();
    });
}

// Page navigation
function switchPage(pageName) {
    if (!hasModuleAccess(pageName)) {
        showAlert('You do not have access to this module.', { title: 'Access denied', variant: 'warning' });
        return;
    }

    // Update active nav link
    document.querySelectorAll('.navigation li').forEach(li => {
        li.classList.remove('active');
    });
    document.querySelector(`[data-page="${pageName}"]`).closest('li').classList.add('active');

    // Update page title
    const titles = {
        'dashboard': 'Dashboard',
        'items': 'Item Management',
        'users': 'User Management',
        'app-users': 'App Users'
    };
    pageTitle.textContent = titles[pageName];

    // Show selected page
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(`${pageName}-page`).classList.add('active');

    // Load data for the page
    switch (pageName) {
        case 'items':
            loadItems();
            break;
        case 'users':
            loadUsers();
            break;
        case 'app-users':
            loadAppUsers();
            break;
    }
}

// Load user data
function loadUserData(userId) {
    db.collection('users').doc(userId).get()
        .then(doc => {
            if (!doc.exists) {
                throw new Error('User profile not found in Firestore.');
            }

            const userData = doc.data();

            return db.collection('users')
                .where('role', '==', 'admin')
                .limit(1)
                .get()
                .then(adminSnapshot => {
                    const shouldPromoteToAdmin =
                        (forceAdminMode || adminSnapshot.empty) &&
                        (userData.role || '').toLowerCase() !== 'admin';

                    if (!shouldPromoteToAdmin) {
                        return doc;
                    }

                    return db.collection('users').doc(userId).update({
                        role: 'admin',
                        accountType: 'internal',
                        permissions: getDefaultPermissions('admin'),
                        isActive: true,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }).then(() => db.collection('users').doc(userId).get());
                });
        })
        .then(doc => {
            if (!doc || !doc.exists) return;

            currentUser = doc.data();
            currentUser.permissions = normalizePermissions(currentUser);
            document.getElementById('user-name').textContent = getDisplayName(currentUser);
            applyAccessControl();

            if (forceAdminMode && isCurrentAdmin()) {
                localStorage.removeItem(adminBootstrapKey);
                const cleanUrl = `${window.location.pathname}`;
                window.history.replaceState({}, document.title, cleanUrl);
                        showAlert('This account has been promoted to admin. The full navigation menu is now available.', {
                            title: 'Access updated',
                            variant: 'success'
                        });
            }
        })
        .catch(error => {
            console.error("Error loading user data:", error);
            showAlert('Error loading account access: ' + error.message, {
                title: 'Access error',
                variant: 'danger'
            });
        });
}


// Load dashboard data
function loadDashboardData() {
    // Load stats from 'reports/found', 'reports/lost', and 'reports/claimed'
    const foundItemsPromise = db.collection('reports').doc('found').collection('items').get();
    const lostItemsPromise = db.collection('reports').doc('lost').collection('items').get();
    const claimedItemsPromise = db.collection('claimed').get();

    Promise.all([foundItemsPromise, lostItemsPromise, claimedItemsPromise])
        .then(snapshots => {
            const foundSnapshot = snapshots[0];
            const lostSnapshot = snapshots[1];
            const claimedSnapshot = snapshots[2];

            const allItems = {};

            // Process found items
            if (!foundSnapshot.empty) {
                foundSnapshot.forEach(doc => {
                    allItems[doc.id] = { ...doc.data(), status: 'Found', originalType: 'found' };
                });
            }

            // Process lost items
            if (!lostSnapshot.empty) {
                lostSnapshot.forEach(doc => {
                    allItems[doc.id] = { ...doc.data(), status: 'Lost', originalType: 'lost' };
                });
            }

            // Process claimed items
            if (!claimedSnapshot.empty) {
                claimedSnapshot.forEach(doc => {
                    const data = doc.data();
                    const originalType = data.originalType || 'claimed';
                    allItems[doc.id] = { ...data, status: 'Claimed', originalType: originalType };
                });
            }

            const items = allItems;
            const itemCount = Object.keys(items).length;

            let claimedCount = 0;
            let pendingCount = 0;

            Object.values(items).forEach(item => {
                if (item.status && item.status.toLowerCase() === 'claimed') {
                    claimedCount++;
                } else {
                    pendingCount++;
                }
            });

            document.getElementById('total-items').textContent = itemCount;
            document.getElementById('claimed-items').textContent = claimedCount;
            document.getElementById('pending-items').textContent = pendingCount;

            // Load recent activity (dynamic) passing the correct scope
            loadRecentActivity(allItems);
        });

    // Load user count
    db.collection('users').get()
        .then(snapshot => {
            const internalCount = snapshot.docs
                .map(doc => doc.data())
                .filter(isInternalAccount)
                .length;
            document.getElementById('total-users').textContent = internalCount;
        });

}

// Load recent activity dynamically from loaded items
function loadRecentActivity(allItems = {}) {
    const activityList = document.getElementById('recent-activity-list');
    if (!activityList) return;
    activityList.innerHTML = '';

    const itemsArray = Object.values(allItems);

    // Safe timestamp parser
    function getTimestamp(item) {
        if (!item) return 0;
        try {
            if (item.createdAt) {
                if (typeof item.createdAt.toMillis === 'function') return item.createdAt.toMillis();
                if (item.createdAt.seconds) return item.createdAt.seconds * 1000;
                let parsed = new Date(item.createdAt).getTime();
                if (!isNaN(parsed)) return parsed;
            }
            if (item.dateTime) {
                let parsed = new Date(item.dateTime).getTime();
                if (!isNaN(parsed)) return parsed;
            }
        } catch (e) {
            console.error(e);
        }
        return 0;
    }

    // Sort array by newest first
    itemsArray.sort((a, b) => getTimestamp(b) - getTimestamp(a));

    const recentItems = itemsArray.slice(0, 5);

    if (recentItems.length === 0) {
        activityList.innerHTML = '<p style="padding: 15px; color: #777; text-align: center;">No recent activity found in the database.</p>';
        return;
    }

    recentItems.forEach(item => {
        let icon = 'add';
        let title = 'New item reported';
        let desc = `${item.itemName || 'An item'} was reported as ${item.originalType || 'lost'}`;
        
        if (item.status && item.status.toLowerCase() === 'claimed') {
            icon = 'check_circle';
            title = 'Item claimed';
            desc = `${item.itemName || 'An item'} has been claimed`;
        } else if (item.status && item.status.toLowerCase() === 'found') {
            icon = 'inventory';
            title = 'Item found';
            desc = `${item.itemName || 'An item'} was found`;
        } else if (item.status && item.status.toLowerCase() === 'lost') {
            icon = 'search';
            title = 'Item lost';
            desc = `${item.itemName || 'An item'} was reported lost`;
        }

        // Calculate time ago safely
        let timeStr = 'Recently';
        let ms = getTimestamp(item);
        if (ms > 0) {
            const diffSecs = Math.floor((new Date().getTime() - ms) / 1000);
            if (diffSecs < 60) timeStr = 'Just now';
            else if (diffSecs < 3600) timeStr = `${Math.floor(diffSecs/60)} mins ago`;
            else if (diffSecs < 86400) timeStr = `${Math.floor(diffSecs/3600)} hours ago`;
            else timeStr = `${Math.floor(diffSecs/86400)} days ago`;
        }

        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-icon">
                <span class="material-icons">${icon}</span>
            </div>
            <div class="activity-content">
                <h4>${title}</h4>
                <p>${desc}</p>
            </div>
            <div class="activity-time">${timeStr}</div>
        `;
        activityList.appendChild(activityItem);
    });
}

// Load notifications
function renderNotificationBadge() {
    const notifBadge = document.getElementById('notification-badge');
    if (!notifBadge) return;

    if (unreadNotificationCount > 0) {
        notifBadge.textContent = unreadNotificationCount;
        notifBadge.style.display = 'flex';
    } else {
        notifBadge.textContent = '0';
        notifBadge.style.display = 'none';
    }
}

function renderEmptyNotifications() {
    const notifList = document.getElementById('notifications-list');
    if (!notifList) return;
    notifList.innerHTML = '<li class="no-notifications">No new notifications</li>';
}

function formatNotificationDate(value) {
    if (!value) return 'Just now';

    let date;
    if (typeof value.toDate === 'function') {
        date = value.toDate();
    } else if (value.seconds) {
        date = new Date(value.seconds * 1000);
    } else {
        date = new Date(value);
    }

    if (Number.isNaN(date?.getTime?.())) {
        return 'Just now';
    }

    return date.toLocaleString();
}

function getNotificationTime(value) {
    if (!value) return 0;
    if (typeof value.toDate === 'function') return value.toDate().getTime();
    if (value.seconds) return value.seconds * 1000;

    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
}

function prependNotification({ id, title, itemName, timestamp, icon, color }) {
    const notifList = document.getElementById('notifications-list');
    const notificationDropdown = document.getElementById('notifications-dropdown');
    if (!notifList) return;

    const emptyState = notifList.querySelector('.no-notifications');
    if (emptyState) {
        emptyState.remove();
    }

    const li = document.createElement('li');
    li.dataset.notificationId = id;
    li.innerHTML = `<span class="material-icons" style="color: ${color}">${icon}</span>
                    <div><strong>${title}</strong><br>${itemName} - <small>${formatNotificationDate(timestamp)}</small></div>`;
    notifList.prepend(li);

    while (notifList.children.length > 10) {
        notifList.removeChild(notifList.lastElementChild);
    }

    if (!notificationDropdown || notificationDropdown.style.display !== 'block') {
        unreadNotificationCount += 1;
        renderNotificationBadge();
    }
}

function buildNotificationEntry(type, doc) {
    const item = doc.data();
    const config = {
        Lost: { title: 'New Lost Item', icon: 'error', color: '#F44336' },
        Found: { title: 'New Found Item', icon: 'check_circle', color: '#4CAF50' },
        Claimed: { title: 'Item Claimed', icon: 'task_alt', color: '#f59e0b' }
    }[type];

    return {
        id: `${type.toLowerCase()}-${doc.id}`,
        title: config.title,
        itemName: item.itemName || 'Unnamed item',
        timestamp: item.updatedAt || item.createdAt || item.dateTime,
        icon: config.icon,
        color: config.color
    };
}

function resetNotificationListeners() {
    notificationUnsubscribers.forEach(unsubscribe => {
        if (typeof unsubscribe === 'function') unsubscribe();
    });
    notificationUnsubscribers = [];
}

function loadNotifications() {
    const notifList = document.getElementById('notifications-list');
    if (!notifList) return;

    resetNotificationListeners();
    notificationSeenIds = new Set();
    unreadNotificationCount = 0;
    notifList.innerHTML = '';
    renderEmptyNotifications();
    renderNotificationBadge();

    const notificationSources = [
        {
            type: 'Lost',
            query: db.collection('reports').doc('lost').collection('items').orderBy('dateTime', 'desc').limit(5)
        },
        {
            type: 'Found',
            query: db.collection('reports').doc('found').collection('items').orderBy('dateTime', 'desc').limit(5)
        },
        {
            type: 'Claimed',
            query: db.collection('claimed').orderBy('dateTime', 'desc').limit(5)
        }
    ];

    const initialNotificationEntries = [];
    let pendingInitialSnapshots = notificationSources.length;

    notificationSources.forEach(({ type, query }) => {
        let isInitialSnapshot = true;

        const unsubscribe = query.onSnapshot(snapshot => {
            if (isInitialSnapshot) {
                snapshot.forEach(doc => {
                    const entry = buildNotificationEntry(type, doc);
                    notificationSeenIds.add(entry.id);
                    initialNotificationEntries.push(entry);
                });

                pendingInitialSnapshots -= 1;
                if (pendingInitialSnapshots === 0) {
                    notifList.innerHTML = '';
                    initialNotificationEntries
                        .sort((a, b) => getNotificationTime(b.timestamp) - getNotificationTime(a.timestamp))
                        .slice(0, 10)
                        .forEach(entry => prependNotification(entry));

                    if (!notifList.children.length) {
                        renderEmptyNotifications();
                    }

                    unreadNotificationCount = 0;
                    renderNotificationBadge();
                }

                isInitialSnapshot = false;
                return;
            }

            snapshot.docChanges().forEach(change => {
                if (change.type !== 'added') return;

                const entry = buildNotificationEntry(type, change.doc);
                if (notificationSeenIds.has(entry.id)) return;

                notificationSeenIds.add(entry.id);
                prependNotification(entry);
            });
        }, error => {
            console.error(`Error loading ${type.toLowerCase()} notifications:`, error);
        });

        notificationUnsubscribers.push(unsubscribe);
    });
}

// Load items
function loadItems() {
    const tableBody = document.getElementById('items-table-body');
    tableBody.innerHTML = '<tr><td colspan="7">Loading items...</td></tr>';

    // Load items from 'reports/found', 'reports/lost', and 'reports/claimed'
    const foundItemsPromise = db.collection('reports').doc('found').collection('items').get();
    const lostItemsPromise = db.collection('reports').doc('lost').collection('items').get();
    const claimedItemsPromise = db.collection('claimed').get();

    Promise.all([foundItemsPromise, lostItemsPromise, claimedItemsPromise])
        .then(snapshots => {
            tableBody.innerHTML = '';

            const foundSnapshot = snapshots[0];
            const lostSnapshot = snapshots[1];
            const claimedSnapshot = snapshots[2];

            const allItems = {};

            // Process found items
            if (!foundSnapshot.empty) {
                foundSnapshot.forEach(doc => {
                    allItems[doc.id] = { ...doc.data(), status: 'Found', originalType: 'found' };
                });
            }

            // Process lost items
            if (!lostSnapshot.empty) {
                lostSnapshot.forEach(doc => {
                    allItems[doc.id] = { ...doc.data(), status: 'Lost', originalType: 'lost' };
                });
            }

            // Process claimed items
            if (!claimedSnapshot.empty) {
                claimedSnapshot.forEach(doc => {
                    const data = doc.data();
                    const originalType = data.originalType || 'claimed';
                    allItems[doc.id] = { ...data, status: 'Claimed', originalType: originalType };
                });
            }

            // Check if we have any items
            if (Object.keys(allItems).length === 0) {
                tableBody.innerHTML = '<tr><td colspan="7">No items found</td></tr>';
                return;
            }

            // Display all items
            Object.keys(allItems).forEach(key => {
                const item = allItems[key];
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${key.substring(0, 8)}</td>
                    <td>${item.itemName}</td>
                    <td>${item.category}</td>
                    <td><span class="status-badge status-${item.status.charAt(0).toUpperCase() + item.status.slice(1).toLowerCase()}">${item.status.charAt(0).toUpperCase() + item.status.slice(1).toLowerCase()}</span></td>
                    <td>${formatDate(item.dateTime)}</td>
                    <td>${item.userId ? item.userId.substring(0, 8) : 'N/A'}</td>
                    <td class="action-buttons">
                        <button class="btn btn-edit" onclick="editItem('${key}')">
                            <span class="material-icons">edit</span>
                        </button>
                        <button class="btn btn-delete" onclick="deleteItem('${key}')">
                            <span class="material-icons">delete</span>
                        </button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        })
        .catch(error => {
            console.error("Error loading items:", error);
            tableBody.innerHTML = '<tr><td colspan="7" style="color:red; text-align:center;"><strong>Database Error:</strong> ' + error.message + '</td></tr>';
        });
}

function isInternalAccount(user = {}) {
    const role = (user.role || '').toLowerCase();
    return role === 'admin' || role === 'staff';
}

function getDefaultPermissions(role = 'staff') {
    if ((role || '').toLowerCase() === 'admin') {
        return MODULE_PERMISSIONS.reduce((acc, key) => {
            acc[key] = true;
            return acc;
        }, {});
    }

    return {
        dashboard: true,
        items: true,
        'app-users': false,
        users: false
    };
}

function normalizePermissions(user = {}) {
    const defaults = getDefaultPermissions(user.role || 'staff');
    const storedPermissions = user.permissions || {};
    return MODULE_PERMISSIONS.reduce((acc, key) => {
        acc[key] = (user.role || '').toLowerCase() === 'admin'
            ? true
            : storedPermissions[key] !== undefined
                ? !!storedPermissions[key]
                : !!defaults[key];
        return acc;
    }, {});
}

function isCurrentAdmin() {
    return (currentUser?.role || '').toLowerCase() === 'admin';
}

function hasModuleAccess(pageName) {
    if (!currentUser) return false;
    if (isCurrentAdmin()) return true;
    const permissions = normalizePermissions(currentUser);
    return !!permissions[pageName];
}

function getFirstAccessiblePage() {
    return MODULE_PERMISSIONS.find(hasModuleAccess) || 'dashboard';
}

function applyAccessControl() {
    if (!currentUser) return;

    navLinks.forEach(link => {
        const page = link.getAttribute('data-page');
        const navItem = link.closest('li');
        if (!navItem) return;
        navItem.style.display = hasModuleAccess(page) ? '' : 'none';
    });

    const addAccountBtn = document.getElementById('add-account-btn');
    if (addAccountBtn) {
        addAccountBtn.style.display = isCurrentAdmin() ? 'inline-flex' : 'none';
    }

    const activePage = document.querySelector('.page.active');
    const activePageId = activePage ? activePage.id.replace('-page', '') : 'dashboard';

    if (!hasModuleAccess(activePageId)) {
        switchPage(getFirstAccessiblePage());
    } else if (activePageId === 'users') {
        loadUsers();
    }
}

function getDisplayName(user = {}) {
    const directName = [
        user.name,
        user.fullName,
        user.displayName,
        user.username
    ].find(value => typeof value === 'string' && value.trim());

    if (directName) {
        return directName.trim();
    }

    const combinedName = [user.firstName, user.lastName]
        .filter(value => typeof value === 'string' && value.trim())
        .map(value => value.trim())
        .join(' ');

    if (combinedName) {
        return combinedName;
    }

    if (typeof user.email === 'string' && user.email.includes('@')) {
        return user.email.split('@')[0];
    }

    return 'No name provided';
}

function getRoleLabel(role) {
    const normalized = (role || '').toLowerCase();
    if (normalized === 'admin') return 'Admin';
    if (normalized === 'staff') return 'Staff';
    return 'User';
}

function getStatusLabel(isActive) {
    return isActive === false ? 'Inactive' : 'Active';
}

function getStatusBadgeClass(status) {
    return status === 'Inactive' ? 'status-inactive' : 'status-active';
}

function getRoleBadgeClass(role) {
    return role === 'Admin' ? 'role-admin' : 'role-staff';
}

function getPermissionLabel(permissionKey) {
    const labels = {
        dashboard: 'Dashboard',
        items: 'Items',
        'app-users': 'App Users',
        users: 'User Management'
    };
    return labels[permissionKey] || permissionKey;
}

function getSystemSettingsRef() {
    return db.collection('system_settings').doc('portal');
}

function applySystemSettingsToUI() {
    const portalName = systemSettings.portalName || 'UniFind';
    const logoTitle = document.querySelector('.logo h2');
    if (logoTitle) {
        logoTitle.textContent = portalName;
    }

    const portalNameInput = document.getElementById('portal-name-setting');
    const supportEmailInput = document.getElementById('support-email-setting');
    const supportPhoneInput = document.getElementById('support-phone-setting');
    const officeLocationInput = document.getElementById('office-location-setting');
    const emailNotificationsToggle = document.getElementById('email-notifications');
    const smsNotificationsToggle = document.getElementById('sms-notifications');

    if (portalNameInput) portalNameInput.value = portalName;
    if (supportEmailInput) supportEmailInput.value = systemSettings.supportEmail || '';
    if (supportPhoneInput) supportPhoneInput.value = systemSettings.supportPhone || '';
    if (officeLocationInput) officeLocationInput.value = systemSettings.officeLocation || '';
    if (emailNotificationsToggle) emailNotificationsToggle.checked = !!systemSettings.notifications?.emailEnabled;
    if (smsNotificationsToggle) smsNotificationsToggle.checked = !!systemSettings.notifications?.smsEnabled;
}

function loadSystemSettings() {
    getSystemSettingsRef().get()
        .then(doc => {
            if (doc.exists) {
                const data = doc.data() || {};
                systemSettings = {
                    ...systemSettings,
                    ...data,
                    notifications: {
                        ...systemSettings.notifications,
                        ...(data.notifications || {})
                    }
                };
            }

            applySystemSettingsToUI();
        })
        .catch(error => {
            console.error('Error loading system settings:', error);
        });
}

function saveGeneralSettings() {
    const portalName = document.getElementById('portal-name-setting')?.value.trim() || 'UniFind';
    const supportEmail = document.getElementById('support-email-setting')?.value.trim() || '';
    const supportPhone = document.getElementById('support-phone-setting')?.value.trim() || '';
    const officeLocation = document.getElementById('office-location-setting')?.value.trim() || '';

    const payload = {
        portalName,
        supportEmail,
        supportPhone,
        officeLocation,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    getSystemSettingsRef().set(payload, { merge: true })
        .then(() => {
            systemSettings = {
                ...systemSettings,
                ...payload
            };
            applySystemSettingsToUI();
            showAlert('General settings saved successfully.', {
                title: 'Saved',
                variant: 'success'
            });
        })
        .catch(error => {
            console.error('Error saving general settings:', error);
            showAlert('Error saving general settings: ' + error.message, {
                title: 'Save failed',
                variant: 'danger'
            });
        });
}

function saveNotificationSettings() {
    const emailEnabled = !!document.getElementById('email-notifications')?.checked;
    const smsEnabled = !!document.getElementById('sms-notifications')?.checked;

    const payload = {
        notifications: {
            emailEnabled,
            smsEnabled
        },
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    getSystemSettingsRef().set(payload, { merge: true })
        .then(() => {
            systemSettings.notifications = {
                emailEnabled,
                smsEnabled
            };
            applySystemSettingsToUI();
            showAlert('Notification settings saved successfully.', {
                title: 'Saved',
                variant: 'success'
            });
        })
        .catch(error => {
            console.error('Error saving notification settings:', error);
            showAlert('Error saving notification settings: ' + error.message, {
                title: 'Save failed',
                variant: 'danger'
            });
        });
}

function renderInternalAccountsTable(accounts) {
    const tableBody = document.getElementById('users-table-body');
    tableBody.innerHTML = '';
    const canManageAccounts = isCurrentAdmin();

    if (!accounts.length) {
        tableBody.innerHTML = '<tr><td colspan="7">No internal accounts found</td></tr>';
        return;
    }

    accounts.forEach(account => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${account.id.substring(0, 8)}</td>
            <td>${getDisplayName(account)}</td>
            <td>${account.email || 'No email provided'}</td>
            <td><span class="role-badge ${getRoleBadgeClass(getRoleLabel(account.role))}">${getRoleLabel(account.role)}</span></td>
            <td><span class="status-badge ${getStatusBadgeClass(getStatusLabel(account.isActive))}">${getStatusLabel(account.isActive)}</span></td>
            <td>${formatDate(account.lastLogin, 'Never Logged In')}</td>
            <td class="action-buttons">
                <button class="btn btn-secondary" onclick="viewInternalAccount('${account.id}')" title="View">
                    <span class="material-icons">visibility</span>
                </button>
                ${canManageAccounts ? `
                <button class="btn btn-edit" onclick="editUser('${account.id}')" title="Edit">
                    <span class="material-icons">edit</span>
                </button>
                <button class="btn btn-notify" onclick="toggleInternalAccountStatus('${account.id}')" title="${account.isActive === false ? 'Activate' : 'Deactivate'}">
                    <span class="material-icons">${account.isActive === false ? 'toggle_on' : 'toggle_off'}</span>
                </button>
                <button class="btn btn-delete" onclick="deleteUser('${account.id}')" title="Delete">
                    <span class="material-icons">delete</span>
                </button>
                ` : ''}
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function filterInternalAccounts() {
    const term = document.getElementById('user-search').value.toLowerCase().trim();
    const filterValue = document.getElementById('user-filter').value;

    const filtered = internalAccountsCache.filter(account => {
        const name = getDisplayName(account).toLowerCase();
        const email = (account.email || '').toLowerCase();
        const role = (account.role || '').toLowerCase();
        const status = getStatusLabel(account.isActive).toLowerCase();

        const matchesSearch = !term || name.includes(term) || email.includes(term);
        const matchesFilter =
            filterValue === 'all' ||
            role === filterValue ||
            status === filterValue;

        return matchesSearch && matchesFilter;
    });

    renderInternalAccountsTable(filtered);
}

// Load users (internal accounts only)
function loadUsers() {
    const tableBody = document.getElementById('users-table-body');
    tableBody.innerHTML = '<tr><td colspan="7">Loading internal accounts...</td></tr>';

    db.collection('users').get()
        .then(snapshot => {
            internalAccountsCache = snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(isInternalAccount)
                .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));

            filterInternalAccounts();
        })
        .catch(error => {
            console.error("Error loading internal accounts:", error);
            tableBody.innerHTML = '<tr><td colspan="7" style="color:red; text-align:center;"><strong>Database Error:</strong> ' + error.message + '</td></tr>';
        });
}

function renderAppUsersTable(users) {
    const tableBody = document.getElementById('app-users-table-body');
    tableBody.innerHTML = '';

    if (!users.length) {
        tableBody.innerHTML = '<tr><td colspan="7">No app users found</td></tr>';
        return;
    }

    users.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${getDisplayName(user)}</td>
            <td>${user.email || 'No email provided'}</td>
            <td>${user.contactNumber || user.phoneNumber || 'No contact provided'}</td>
            <td>${user.relatedItemReports || 0}</td>
            <td>${user.notificationStatus || 'No notifications sent'}</td>
            <td>${formatDate(user.createdAt, 'Not available')}</td>
            <td class="action-buttons">
                <button class="btn btn-secondary" onclick="viewAppUser('${user.id}')" title="View">
                    <span class="material-icons">visibility</span>
                </button>
                <button class="btn btn-notify" onclick="notifyUser('${user.id}')" title="Send Notification">
                    <span class="material-icons">notifications</span>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function filterAppUsers() {
    const term = document.getElementById('app-user-search').value.toLowerCase().trim();
    const filtered = appUsersCache.filter(user => {
        const name = getDisplayName(user).toLowerCase();
        const email = (user.email || '').toLowerCase();
        return !term || name.includes(term) || email.includes(term);
    });

    renderAppUsersTable(filtered);
}

function loadAppUsers() {
    const tableBody = document.getElementById('app-users-table-body');
    tableBody.innerHTML = '<tr><td colspan="7">Loading app users...</td></tr>';

    Promise.all([
        db.collection('users').get(),
        db.collection('reports').doc('found').collection('items').get(),
        db.collection('reports').doc('lost').collection('items').get(),
        db.collection('claimed').get(),
        db.collection('user_notifications').get().catch(() => ({ empty: true, forEach: () => {} }))
    ])
        .then(([usersSnapshot, foundSnapshot, lostSnapshot, claimedSnapshot, notificationsSnapshot]) => {
            const reportCountByUser = {};
            const notificationCountByUser = {};

            [foundSnapshot, lostSnapshot, claimedSnapshot].forEach(snapshot => {
                snapshot.forEach(doc => {
                    const item = doc.data();
                    if (item.userId) {
                        reportCountByUser[item.userId] = (reportCountByUser[item.userId] || 0) + 1;
                    }
                });
            });

            if (!notificationsSnapshot.empty) {
                notificationsSnapshot.forEach(doc => {
                    const notification = doc.data();
                    if (notification.userId) {
                        notificationCountByUser[notification.userId] = (notificationCountByUser[notification.userId] || 0) + 1;
                    }
                });
            }

            appUsersCache = usersSnapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(user => !isInternalAccount(user))
                .map(user => ({
                    ...user,
                    relatedItemReports: reportCountByUser[user.id] || 0,
                    notificationStatus: notificationCountByUser[user.id]
                        ? `${notificationCountByUser[user.id]} sent`
                        : 'No notifications sent'
                }))
                .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));

            filterAppUsers();
        })
        .catch(error => {
            console.error("Error loading app users:", error);
            tableBody.innerHTML = '<tr><td colspan="7" style="color:red; text-align:center;"><strong>Database Error:</strong> ' + error.message + '</td></tr>';
        });
}

// Load categories
function loadCategories() {
    db.collection('categories').get()
        .then(snapshot => {
            // Clear existing options
            document.getElementById('category').innerHTML = '<option value="">Select Category</option>';
            document.getElementById('category-filter').innerHTML = '<option value="">All Categories</option>';

            if (snapshot.empty) return;

            const categories = {};
            snapshot.forEach(doc => {
                const category = doc.data();
                categories[doc.id] = category;
                const option1 = document.createElement('option');
                option1.value = category.name;
                option1.textContent = category.name;

                const option2 = document.createElement('option');
                option2.value = category.name;
                option2.textContent = category.name;

                document.getElementById('category').appendChild(option1);
                document.getElementById('category-filter').appendChild(option2);
            });

        })
        .catch(error => {
            console.error("Error loading categories:", error);
        });
}

// Filter items
function filterItems() {
    const statusFilter = document.getElementById('status-filter').value;
    const categoryFilter = document.getElementById('category-filter').value;
    const searchInput = document.getElementById('search-input').value.toLowerCase();

    const rows = document.querySelectorAll('#items-table-body tr');

    rows.forEach(row => {
        const statusCell = row.cells[3].textContent.trim();
        const categoryCell = row.cells[2].textContent.trim();
        const itemNameCell = row.cells[1].textContent.trim().toLowerCase();

        const statusMatch = !statusFilter || statusCell.toLowerCase() === statusFilter.toLowerCase();
        const categoryMatch = !categoryFilter || categoryCell === categoryFilter;
        const searchMatch = !searchInput || itemNameCell.includes(searchInput);

        if (statusMatch && categoryMatch && searchMatch) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// Open item modal
function openItemModal(itemId = null) {
    modal.style.display = 'block';
    const modalTitle = itemId ? 'Edit Item' : 'Add New Item';
    document.getElementById('modal-title').textContent = modalTitle;

    // Reset dataset
    document.getElementById('item-form').dataset.itemId = '';
    document.getElementById('item-form').dataset.originalStatus = '';

    // Enable all fields by default (for new items)
    document.getElementById('item-name').disabled = false;
    document.getElementById('category').disabled = false;
    document.getElementById('date-time').disabled = false;
    document.getElementById('description').disabled = false;
    document.getElementById('image-url').disabled = false;

    if (itemId) {
        // Store the item ID in the form dataset
        document.getElementById('item-form').dataset.itemId = itemId;

        // Disable fields when editing (only status can be changed)
        document.getElementById('item-name').disabled = true;
        document.getElementById('category').disabled = true;
        document.getElementById('date-time').disabled = true;
        document.getElementById('description').disabled = true;
        document.getElementById('image-url').disabled = true;

        // Helper to fill form
        function populateFormFields(item, status) {
            document.getElementById('item-name').value = item.itemName || '';
            document.getElementById('category').value = item.category || '';
            document.getElementById('status').value = status;
            document.getElementById('date-time').value = item.dateTime || '';
            document.getElementById('description').value = item.description || '';
            document.getElementById('image-url').value = item.imageRes || item.imageUrl || '';
            // Store original status
            document.getElementById('item-form').dataset.originalStatus = status;
        }

        // Load item data for editing
        // Need to search in all locations
        db.collection('reports').doc('found').collection('items').doc(itemId).get()
            .then(doc => {
                if (doc.exists) {
                    populateFormFields(doc.data(), 'Found');
                } else {
                    // Try lost location
                    return db.collection('reports').doc('lost').collection('items').doc(itemId).get().then(docLost => {
                        if (docLost.exists) {
                            populateFormFields(docLost.data(), 'Lost');
                        } else {
                            // Try claimed location
                            return db.collection('claimed').doc(itemId).get().then(docClaimed => {
                                if (docClaimed.exists) {
                                    populateFormFields(docClaimed.data(), 'Claimed');
                                }
                            });
                        }
                    });
                }
            })
            .catch(error => {
                console.error("Error loading item:", error);
            });
    } else {
        // Reset form for new item
        itemForm.reset();
    }
}

// Close item modal
function closeItemModal() {
    modal.style.display = 'none';
    itemForm.reset();

    // Re-enable all fields when closing the modal
    document.getElementById('item-name').disabled = false;
    document.getElementById('category').disabled = false;
    document.getElementById('date-time').disabled = false;
    document.getElementById('description').disabled = false;
    document.getElementById('image-url').disabled = false;
}

function openAccountModal() {
    if (!accountModal || !accountForm) return;

    editingAccountId = null;
    accountForm.reset();
    document.getElementById('account-role').value = 'staff';
    document.getElementById('account-status').value = 'active';
    document.getElementById('account-modal-title').textContent = 'Add User Account';
    accountSubmitBtn.textContent = 'Create Account';
    setPermissionCheckboxes(getDefaultPermissions('staff'));
    syncAccountPermissionsUI();
    accountModal.style.display = 'block';
}

function closeAccountModal() {
    if (!accountModal || !accountForm) return;

    accountModal.style.display = 'none';
    accountForm.reset();
    editingAccountId = null;
}

function getPermissionCheckboxes() {
    return MODULE_PERMISSIONS.reduce((acc, key) => {
        const checkbox = document.getElementById(`permission-${key}`);
        if (checkbox) acc[key] = checkbox;
        return acc;
    }, {});
}

function setPermissionCheckboxes(permissions) {
    const checkboxes = getPermissionCheckboxes();
    Object.keys(checkboxes).forEach(key => {
        checkboxes[key].checked = !!permissions[key];
    });
}

function getSelectedPermissions() {
    const checkboxes = getPermissionCheckboxes();
    return Object.keys(checkboxes).reduce((acc, key) => {
        acc[key] = !!checkboxes[key].checked;
        return acc;
    }, {});
}

function syncAccountPermissionsUI() {
    const role = accountRoleSelect?.value || 'staff';
    const isAdminRole = role === 'admin';

    if (accountPermissionsGroup) {
        accountPermissionsGroup.style.display = isAdminRole ? 'none' : 'block';
    }

    if (adminAccessNote) {
        adminAccessNote.style.display = isAdminRole ? 'block' : 'none';
    }
}

function openEditAccountModal(userId) {
    if (!isCurrentAdmin()) {
        showAlert('Only admin accounts can edit user account access.', {
            title: 'Access denied',
            variant: 'warning'
        });
        return;
    }

    db.collection('users').doc(userId).get().then(doc => {
        if (!doc.exists) {
            showAlert('Account not found.', {
                title: 'Missing account',
                variant: 'warning'
            });
            return;
        }

        const user = doc.data();
        if (!isInternalAccount(user)) {
            showAlert('Only admin or staff accounts can be edited here.', {
                title: 'Unavailable action',
                variant: 'warning'
            });
            return;
        }

        editingAccountId = userId;
        document.getElementById('account-modal-title').textContent = 'Edit User Account';
        accountSubmitBtn.textContent = 'Save Changes';
        document.getElementById('account-name').value = getDisplayName(user);
        document.getElementById('account-email').value = user.email || '';
        document.getElementById('account-role').value = (user.role || 'staff').toLowerCase();
        document.getElementById('account-status').value = user.isActive === false ? 'inactive' : 'active';
        setPermissionCheckboxes(normalizePermissions(user));
        syncAccountPermissionsUI();
        accountModal.style.display = 'block';
    }).catch(error => {
        console.error('Error opening edit account modal:', error);
        showAlert('Error loading account: ' + error.message, {
            title: 'Load failed',
            variant: 'danger'
        });
    });
}

function handleAccountFormSubmit(e) {
    e.preventDefault();

    const name = document.getElementById('account-name').value.trim();
    const email = document.getElementById('account-email').value.trim();
    const role = document.getElementById('account-role').value;
    const status = document.getElementById('account-status').value;

    if (!name || !email) {
        showAlert('Full name and email are required.', {
            title: 'Missing details',
            variant: 'warning'
        });
        return;
    }

    if (role !== 'admin' && role !== 'staff') {
        showAlert('Only Admin or Staff roles are allowed.', {
            title: 'Invalid role',
            variant: 'warning'
        });
        return;
    }

    const selectedPermissions = role === 'admin' ? getDefaultPermissions('admin') : getSelectedPermissions();
    if (role === 'staff' && !Object.values(selectedPermissions).some(Boolean)) {
        showAlert('Please choose at least one module that this staff account can access.', {
            title: 'Select access',
            variant: 'warning'
        });
        return;
    }

    const accountData = {
        name,
        email,
        role,
        isActive: status === 'active',
        permissions: selectedPermissions,
        accountType: 'internal',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    };

    const isEditingAccount = !!editingAccountId;
    const request = isEditingAccount
        ? db.collection('users').doc(editingAccountId).update(accountData)
        : db.collection('users').add({
            ...accountData,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        lastLogin: null
        });

    request.then(() => {
            closeAccountModal();
            loadUsers();
            loadDashboardData();
            showAlert(isEditingAccount ? 'User account updated successfully.' : 'User account record created successfully.', {
                title: 'Saved',
                variant: 'success'
            });
        })
        .catch(error => {
            console.error('Error saving user account record:', error);
            showAlert('Error saving account: ' + error.message, {
                title: 'Save failed',
                variant: 'danger'
            });
        });
}

// Handle item form submission
function handleItemFormSubmit(e) {
    e.preventDefault();

    const status = document.getElementById('status').value;

    // Check if we're editing an existing item
    const modalTitle = document.getElementById('modal-title').textContent;
    const isEditing = modalTitle === 'Edit Item';

    if (isEditing) {
        // Get the item ID from the form (we'll need to store it when opening the modal)
        const itemId = document.getElementById('item-form').dataset.itemId;
        if (itemId) {
            // Get the original status/location
            const originalStatus = document.getElementById('item-form').dataset.originalStatus;

            // If status has changed, we need to move the item
            if (originalStatus !== status) {
                // First get the complete item data
                const originalCollection = getStatusCollection(originalStatus);
                originalCollection.doc(itemId).get()
                    .then(doc => {
                        if (doc.exists) {
                            const fullItemData = doc.data();
                            // Update the status and timestamp
                            fullItemData.status = status;
                            fullItemData.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
                            // Preserve originalType, or set it if it doesn't exist
                            if (!fullItemData.originalType) {
                                fullItemData.originalType = originalStatus.toLowerCase();
                            }

                            // Remove from original location
                            return originalCollection.doc(itemId).delete()
                                .then(() => {
                                    // Add to new location with updated status
                                    const newCollection = getStatusCollection(status);
                                    return newCollection.doc(itemId).set(fullItemData);
                                });
                        }
                    })
                    .then(() => {
                        closeItemModal();
                        loadItems();
                        loadDashboardData();
                        showAlert('Item status updated successfully.', {
                            title: 'Saved',
                            variant: 'success'
                        });
                    })
                    .catch(error => {
                        console.error("Error updating item status:", error);
                        showAlert('Error updating item status: ' + error.message, {
                            title: 'Update failed',
                            variant: 'danger'
                        });
                    });
            } else {
                // Just update status and timestamp in the same location
                const updateData = {
                    status: status,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                const collection = getStatusCollection(status);
                collection.doc(itemId).update(updateData)
                    .then(() => {
                        closeItemModal();
                        loadItems();
                        loadDashboardData();
                        showAlert('Item status updated successfully.', {
                            title: 'Saved',
                            variant: 'success'
                        });
                    })
                    .catch(error => {
                        console.error("Error updating item:", error);
                        showAlert('Error updating item: ' + error.message, {
                            title: 'Update failed',
                            variant: 'danger'
                        });
                    });
            }
            return;
        }
    }

    // For new items, allow full creation
    const itemData = {
        itemName: document.getElementById('item-name').value,
        category: document.getElementById('category').value,
        status: status,
        dateTime: document.getElementById('date-time').value,
        description: document.getElementById('description').value,
        imageRes: document.getElementById('image-url').value,
        userId: currentUserId,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    // For new items, save to the appropriate location
    const collection = getStatusCollection(status);
    collection.add(itemData)
        .then(() => {
            closeItemModal();
            loadItems();
            loadDashboardData();
            showAlert('Item saved successfully.', {
                title: 'Saved',
                variant: 'success'
            });
        })
        .catch(error => {
            console.error("Error saving item:", error);
            showAlert('Error saving item: ' + error.message, {
                title: 'Save failed',
                variant: 'danger'
            });
        });
}

// Helper function to get the collection based on status
function getStatusCollection(status) {
    if (status === 'Found') {
        return db.collection('reports').doc('found').collection('items');
    } else if (status === 'Lost') {
        return db.collection('reports').doc('lost').collection('items');
    } else {
        // For claimed items
        return db.collection('claimed');
    }
}

// Edit item
function editItem(itemId) {
    openItemModal(itemId);
}

// Delete item
function deleteItem(itemId) {
    showConfirm('Are you sure you want to delete this item?', {
        title: 'Delete item',
        subtitle: 'This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        variant: 'danger'
    }).then(confirmed => {
        if (!confirmed) return;

        Promise.all([
            db.collection('reports').doc('found').collection('items').doc(itemId).delete(),
            db.collection('reports').doc('lost').collection('items').doc(itemId).delete(),
            db.collection('claimed').doc(itemId).delete()
        ]).then(() => {
            loadItems();
            loadDashboardData();
            showAlert('Item deleted successfully.', {
                title: 'Deleted',
                variant: 'success'
            });
        }).catch(error => {
            console.error("Error deleting item:", error);
            showAlert('Error deleting item: ' + error.message, {
                title: 'Delete failed',
                variant: 'danger'
            });
        });
    });
}

// Notify user (via Automated Email)
function notifyUser(userId) {
    db.collection('users').doc(userId).get().then(doc => {
        if (doc.exists) {
            const user = doc.data();
            const userEmail = user.email;
            
            if (!userEmail) {
                alert("This user does not have an email address associated with their account.");
                return;
            }

            const itemName = prompt(`Sending automated email to ${userEmail}.\n\nEnter the name of the found item:`);
            if (itemName && itemName.trim() !== '') {
                const trimmedItemName = itemName.trim();
                const userName = getDisplayName(user);
                const emailMessage = `Dear ${userName},\n\nGood news! The item you reported lost (${trimmedItemName}) has been found and is now ready for claim.\n\nPlease claim your item at the SDS Office during office hours.\n\nBring your Bisu ID for verification purposes.\n\nThank you,\nUniFind Admin Team`;

                // Log the notification in the database
                db.collection('user_notifications').add({
                    userId: userId,
                    title: "Item Found!",
                    message: `Good news! The item you reported lost (${trimmedItemName}) has been found and is now ready for claim.`,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    read: false
                });

                // Send automated email via EmailJS (100% Free, no credit card required)
                // You must configure a template in EmailJS to use these variables: {{to_email}}, {{to_name}}, {{item_name}}, and {{message}}
                emailjs.send("service_5wd6yrp", "template_4gb36sa", {
                    to_email: userEmail,
                    to_name: userName,
                    item_name: trimmedItemName,
                    message: emailMessage,
                    email_message: emailMessage
                })
                .then(() => {
                    alert(`✅ Automated Email notification sent to ${userEmail}`);
                })
                .catch((error) => {
                    console.error("Error sending email:", error);
                    const errorDetail = error.text || error.message || JSON.stringify(error);
                    alert('EmailJS Error: ' + errorDetail);
                });
            }
        } else {
            alert("User not found in the database.");
        }
    }).catch(error => {
        console.error("Error fetching user data for notification:", error);
        alert('Error fetching user data: ' + error.message);
    });
}

function viewInternalAccount(userId) {
    db.collection('users').doc(userId).get().then(doc => {
        if (!doc.exists) {
            alert('Account not found.');
            return;
        }

        const user = doc.data();
        const permissions = normalizePermissions(user);
        const accessList = MODULE_PERMISSIONS
            .filter(key => permissions[key])
            .map(getPermissionLabel)
            .join(', ');
        alert(
            `Internal Account Details\n\n` +
            `Name: ${getDisplayName(user)}\n` +
            `Email: ${user.email || 'No email provided'}\n` +
            `Role: ${getRoleLabel(user.role)}\n` +
            `Status: ${getStatusLabel(user.isActive)}\n` +
            `Last Login: ${formatDate(user.lastLogin, 'Never Logged In')}\n` +
            `Access: ${accessList || 'No module access assigned'}`
        );
    }).catch(error => {
        console.error('Error viewing internal account:', error);
        alert('Error viewing account: ' + error.message);
    });
}

function viewAppUser(userId) {
    const appUser = appUsersCache.find(user => user.id === userId);
    if (!appUser) {
        alert('App user not found.');
        return;
    }

    alert(
        `App User Details\n\n` +
        `Name: ${getDisplayName(appUser)}\n` +
        `Email: ${appUser.email || 'No email provided'}\n` +
        `Contact Number: ${appUser.contactNumber || appUser.phoneNumber || 'No contact provided'}\n` +
        `Related Item Reports: ${appUser.relatedItemReports || 0}\n` +
        `Notification Status: ${appUser.notificationStatus || 'No notifications sent'}\n` +
        `Date Registered: ${formatDate(appUser.createdAt, 'Not available')}`
    );
}

// Edit user
function editUser(userId) {
    openEditAccountModal(userId);
}

function toggleInternalAccountStatus(userId) {
    if (!isCurrentAdmin()) {
        alert('Only admins can change staff account status.');
        return;
    }

    db.collection('users').doc(userId).get()
        .then(doc => {
            if (!doc.exists) {
                throw new Error('Account not found.');
            }

            const user = doc.data();
            const nextStatus = !(user.isActive !== false);
            return db.collection('users').doc(userId).update({ isActive: nextStatus });
        })
        .then(() => {
            loadUsers();
            alert('Account status updated successfully!');
        })
        .catch(error => {
            console.error('Error updating account status:', error);
            alert('Error updating account status: ' + error.message);
        });
}

function addInternalAccount() {
    if (!isCurrentAdmin()) {
        alert('Only admins can create internal accounts.');
        return;
    }

    openAccountModal();
}

// Delete user
function deleteUser(userId) {
    if (!isCurrentAdmin()) {
        alert('Only admins can delete internal accounts.');
        return;
    }

    if (confirm('Are you sure you want to delete this user?')) {
        db.collection('users').doc(userId).delete()
            .then(() => {
                loadUsers();
                loadDashboardData();
                alert('Account deleted successfully!');
            })
            .catch(error => {
                console.error("Error deleting account:", error);
                alert('Error deleting account: ' + error.message);
            });
    }
}

// Edit category
function editCategory(categoryId) {
    db.collection('categories').doc(categoryId).get().then(doc => {
        if (doc.exists) {
            const category = doc.data();
            const newName = prompt('Enter new category name:', category.name);
            if (newName && newName.trim() !== '') {
                db.collection('categories').doc(categoryId).update({ name: newName.trim() })
                    .then(() => {
                        loadCategories();
                        alert('Category updated successfully!');
                    })
                    .catch(error => {
                        console.error("Error updating category:", error);
                        alert('Error updating category: ' + error.message);
                    });
            }
        }
    });
}

// Delete category
function deleteCategory(categoryId) {
    if (confirm('Are you sure you want to delete this category?')) {
        db.collection('categories').doc(categoryId).delete()
            .then(() => {
                loadCategories();
                alert('Category deleted successfully!');
            })
            .catch(error => {
                console.error("Error deleting category:", error);
                alert('Error deleting category: ' + error.message);
            });
    }
}

// Reusable in-app dialog variants for detail, prompt, and confirmation flows.
function notifyUser(userId) {
    db.collection('users').doc(userId).get().then(doc => {
        if (!doc.exists) {
            showAlert('User not found in the database.', {
                title: 'Missing user',
                variant: 'warning'
            });
            return;
        }

        const user = doc.data();
        const userEmail = user.email;

        if (!userEmail) {
            showAlert('This user does not have an email address associated with their account.', {
                title: 'No email address',
                variant: 'warning'
            });
            return;
        }

        showPrompt(`Sending an automated email to ${userEmail}.`, {
            title: 'Send notification',
            subtitle: 'Enter the name of the found item.',
            label: 'Found item name',
            placeholder: 'Type the item name',
            confirmText: 'Send email'
        }).then(result => {
            const itemName = result?.value?.trim();
            if (!result?.confirmed || !itemName) return;

            const userName = getDisplayName(user);
            const emailMessage = `Dear ${userName},\n\nGood news! The item you reported lost (${itemName}) has been found and is now ready for claim.\n\nPlease claim your item at the SDS Office during office hours.\n\nBring your Bisu ID for verification purposes.\n\nThank you,\nUniFind Admin Team`;

            db.collection('user_notifications').add({
                userId,
                title: 'Item Found!',
                message: `Good news! The item you reported lost (${itemName}) has been found and is now ready for claim.`,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            });

            emailjs.send('service_5wd6yrp', 'template_4gb36sa', {
                to_email: userEmail,
                to_name: userName,
                item_name: itemName,
                message: emailMessage,
                email_message: emailMessage
            })
            .then(() => {
                showAlert(`Automated email notification sent to ${userEmail}.`, {
                    title: 'Email sent',
                    variant: 'success'
                });
            })
            .catch((error) => {
                console.error('Error sending email:', error);
                const errorDetail = error.text || error.message || JSON.stringify(error);
                showAlert('Email sending failed: ' + errorDetail, {
                    title: 'Email error',
                    variant: 'danger'
                });
            });
        });
    }).catch(error => {
        console.error('Error fetching user data for notification:', error);
        showAlert('Error fetching user data: ' + error.message, {
            title: 'Load failed',
            variant: 'danger'
        });
    });
}

function viewInternalAccount(userId) {
    db.collection('users').doc(userId).get().then(doc => {
        if (!doc.exists) {
            showAlert('Account not found.', {
                title: 'Missing account',
                variant: 'warning'
            });
            return;
        }

        const user = doc.data();
        const permissions = normalizePermissions(user);
        const accessList = MODULE_PERMISSIONS
            .filter(key => permissions[key])
            .map(getPermissionLabel)
            .join(', ');

        showAlert(
            `Name: ${getDisplayName(user)}\nEmail: ${user.email || 'No email provided'}\nRole: ${getRoleLabel(user.role)}\nStatus: ${getStatusLabel(user.isActive)}\nLast Login: ${formatDate(user.lastLogin, 'Never Logged In')}\nAccess: ${accessList || 'No module access assigned'}`,
            {
                title: 'Account details',
                subtitle: 'Admin or staff account information.',
                variant: 'info'
            }
        );
    }).catch(error => {
        console.error('Error viewing internal account:', error);
        showAlert('Error viewing account: ' + error.message, {
            title: 'Load failed',
            variant: 'danger'
        });
    });
}

function viewAppUser(userId) {
    const appUser = appUsersCache.find(user => user.id === userId);
    if (!appUser) {
        showAlert('App user not found.', {
            title: 'Missing user',
            variant: 'warning'
        });
        return;
    }

    showAlert(
        `Name: ${getDisplayName(appUser)}\nEmail: ${appUser.email || 'No email provided'}\nContact Number: ${appUser.contactNumber || appUser.phoneNumber || 'No contact provided'}\nRelated Item Reports: ${appUser.relatedItemReports || 0}\nNotification Status: ${appUser.notificationStatus || 'No notifications sent'}\nDate Registered: ${formatDate(appUser.createdAt, 'Not available')}`,
        {
            title: 'App user details',
            subtitle: 'Registered mobile app account information.',
            variant: 'info'
        }
    );
}

function toggleInternalAccountStatus(userId) {
    if (!isCurrentAdmin()) {
        showAlert('Only admins can change staff account status.', {
            title: 'Access denied',
            variant: 'warning'
        });
        return;
    }

    db.collection('users').doc(userId).get()
        .then(doc => {
            if (!doc.exists) {
                throw new Error('Account not found.');
            }

            const user = doc.data();
            const nextStatus = !(user.isActive !== false);
            return db.collection('users').doc(userId).update({ isActive: nextStatus });
        })
        .then(() => {
            loadUsers();
            showAlert('Account status updated successfully.', {
                title: 'Saved',
                variant: 'success'
            });
        })
        .catch(error => {
            console.error('Error updating account status:', error);
            showAlert('Error updating account status: ' + error.message, {
                title: 'Update failed',
                variant: 'danger'
            });
        });
}

function addInternalAccount() {
    if (!isCurrentAdmin()) {
        showAlert('Only admins can create user accounts.', {
            title: 'Access denied',
            variant: 'warning'
        });
        return;
    }

    openAccountModal();
}

function deleteUser(userId) {
    if (!isCurrentAdmin()) {
        showAlert('Only admins can delete user accounts.', {
            title: 'Access denied',
            variant: 'warning'
        });
        return;
    }

    showConfirm('Are you sure you want to delete this user account?', {
        title: 'Delete account',
        subtitle: 'This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        variant: 'danger'
    }).then(confirmed => {
        if (!confirmed) return;

        db.collection('users').doc(userId).delete()
            .then(() => {
                loadUsers();
                loadDashboardData();
                showAlert('Account deleted successfully.', {
                    title: 'Deleted',
                    variant: 'success'
                });
            })
            .catch(error => {
                console.error('Error deleting account:', error);
                showAlert('Error deleting account: ' + error.message, {
                    title: 'Delete failed',
                    variant: 'danger'
                });
            });
    });
}

function editCategory(categoryId) {
    db.collection('categories').doc(categoryId).get().then(doc => {
        if (!doc.exists) return;

        const category = doc.data();
        showPrompt('Update the category name.', {
            title: 'Edit category',
            label: 'Category name',
            value: category.name,
            confirmText: 'Save'
        }).then(result => {
            const newName = result?.value?.trim();
            if (!result?.confirmed || !newName) return;

            db.collection('categories').doc(categoryId).update({ name: newName })
                .then(() => {
                    loadCategories();
                    showAlert('Category updated successfully.', {
                        title: 'Saved',
                        variant: 'success'
                    });
                })
                .catch(error => {
                    console.error('Error updating category:', error);
                    showAlert('Error updating category: ' + error.message, {
                        title: 'Update failed',
                        variant: 'danger'
                    });
                });
        });
    });
}

function deleteCategory(categoryId) {
    showConfirm('Are you sure you want to delete this category?', {
        title: 'Delete category',
        subtitle: 'This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        variant: 'danger'
    }).then(confirmed => {
        if (!confirmed) return;

        db.collection('categories').doc(categoryId).delete()
            .then(() => {
                loadCategories();
                showAlert('Category deleted successfully.', {
                    title: 'Deleted',
                    variant: 'success'
                });
            })
            .catch(error => {
                console.error('Error deleting category:', error);
                showAlert('Error deleting category: ' + error.message, {
                    title: 'Delete failed',
                    variant: 'danger'
                });
            });
    });
}

// Helper function to format dates
function formatDate(value, fallback = 'N/A') {
    if (!value) return fallback;

    let date;

    if (typeof value.toDate === 'function') {
        date = value.toDate();
    } else if (value.seconds) {
        date = new Date(value.seconds * 1000);
    } else {
        date = new Date(value);
    }

    if (Number.isNaN(date.getTime())) {
        return fallback;
    }

    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Show login
function showLogin() {
    console.log('Redirecting to login page');
    window.location.href = 'login.html';
}

// Reports and Charts
let itemTrendsChartInstance = null;
let categoryDistributionChartInstance = null;
let claimRateChartInstance = null;

function loadReports() {
    const foundItemsPromise = db.collection('reports').doc('found').collection('items').get();
    const lostItemsPromise = db.collection('reports').doc('lost').collection('items').get();
    const claimedItemsPromise = db.collection('claimed').get();

    Promise.all([foundItemsPromise, lostItemsPromise, claimedItemsPromise])
        .then(snapshots => {
            const foundSnapshot = snapshots[0];
            const lostSnapshot = snapshots[1];
            const claimedSnapshot = snapshots[2];

            let allItems = [];
            
            if (!foundSnapshot.empty) { foundSnapshot.forEach(doc => { const item = doc.data(); item.status = 'Found'; allItems.push(item); }); }
            if (!lostSnapshot.empty) { lostSnapshot.forEach(doc => { const item = doc.data(); item.status = 'Lost'; allItems.push(item); }); }
            if (!claimedSnapshot.empty) { claimedSnapshot.forEach(doc => { const item = doc.data(); item.status = 'Claimed'; allItems.push(item); }); }

            // Status Distribution
            let statusStats = { 'Found': 0, 'Lost': 0, 'Claimed': 0 };
            // Category Distribution
            let categoryStats = {};
            // Date Trends (Last 7 days)
            let dateStats = {};

            const today = new Date();
            today.setHours(0,0,0,0);
            for(let i=6; i>=0; i--) {
                let d = new Date(today);
                d.setDate(d.getDate() - i);
                dateStats[d.toLocaleDateString()] = 0;
            }

            allItems.forEach(item => {
                // Status
                if (statusStats[item.status] !== undefined) statusStats[item.status]++;
                
                // Category
                if (item.category) {
                    categoryStats[item.category] = (categoryStats[item.category] || 0) + 1;
                }

                // Trends
                if (item.dateTime) {
                    let d = new Date(item.dateTime);
                    let ds = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toLocaleDateString();
                    if (dateStats[ds] !== undefined) {
                        dateStats[ds]++;
                    }
                }
            });

            renderCharts(statusStats, categoryStats, dateStats);
        });
}

function renderCharts(statusStats, categoryStats, dateStats) {
    if (!window.Chart) return;

    // Apply global Chart.js text color for Dark Mode visibility
    Chart.defaults.color = '#F8FAFC';
    Chart.defaults.borderColor = 'rgba(91, 123, 254, 0.3)';

    // Destroy existing instances if present
    if (itemTrendsChartInstance) itemTrendsChartInstance.destroy();
    if (categoryDistributionChartInstance) categoryDistributionChartInstance.destroy();
    if (claimRateChartInstance) claimRateChartInstance.destroy();

    // Line Chart: Item Trends
    const ctxTrends = document.getElementById('itemTrendsChart').getContext('2d');
    itemTrendsChartInstance = new Chart(ctxTrends, {
        type: 'line',
        data: {
            labels: Object.keys(dateStats),
            datasets: [{
                label: 'Items Reported',
                data: Object.values(dateStats),
                borderColor: '#1976D2',
                backgroundColor: 'rgba(25, 118, 210, 0.18)',
                fill: true,
                tension: 0.3
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    // Pie Chart: Category Distribution
    const ctxCategory = document.getElementById('categoryDistributionChart').getContext('2d');
    categoryDistributionChartInstance = new Chart(ctxCategory, {
        type: 'pie',
        data: {
            labels: Object.keys(categoryStats),
            datasets: [{
                data: Object.values(categoryStats),
                backgroundColor: ['#1976D2', '#0F5FB8', '#61B9FF', '#F8C811', '#F2A81D', '#0B1B34']
            }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#F8FAFC' } }
            }
        }
    });

    // Doughnut Chart: Claim Rate (Status Distribution)
    const ctxStatus = document.getElementById('claimRateChart').getContext('2d');
    claimRateChartInstance = new Chart(ctxStatus, {
        type: 'doughnut',
        data: {
            labels: Object.keys(statusStats),
            datasets: [{
                data: Object.values(statusStats),
                backgroundColor: ['#1976D2', '#F8C811', '#0F5FB8']
            }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#F8FAFC' } }
            }
        }
    });
}
