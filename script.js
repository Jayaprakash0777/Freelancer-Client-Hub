// This script relies on `firebaseConfig.js` having initialized `firebase` and exposed `auth` and `db` globally (v8 style).

// --- DOM Elements for Authentication ---
const authSection = document.getElementById('auth-section');
const dashboardSection = document.getElementById('dashboard-section');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const authMessage = document.getElementById('auth-message');
const userEmailSpan = document.getElementById('user-email');
const logoutBtn = document.getElementById('logout-btn');

// --- DOM Elements for Navigation Tabs ---
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// --- DOM Elements for Client Management ---
const newClientNameInput = document.getElementById('new-client-name');
const addClientBtn = document.getElementById('add-client-btn');
const clientListUl = document.getElementById('client-list');
const notesManagerSection = document.querySelector('.notes-manager');
const currentClientNameSpan = document.getElementById('current-client-name');
const noteInput = document.getElementById('note-input');
const addNoteBtn = document.getElementById('add-note-btn');
const notesListUl = document.getElementById('notes-list');

let currentSelectedClientId = null;
let currentSelectedClientName = '';
let allClientsData = []; // Store clients for dropdowns

// --- DOM Elements for Task Management ---
const taskClientSelect = document.getElementById('task-client-select');
const newTaskDescriptionInput = document.getElementById('new-task-description');
const newTaskDueDateInput = document.getElementById('new-task-due-date');
const addTaskBtn = document.getElementById('add-task-btn');
const pendingTasksListUl = document.getElementById('pending-tasks-list');
const completedTasksListUl = document.getElementById('completed-tasks-list');

// --- DOM Elements for Billing & Invoicing ---
const invoiceClientSelect = document.getElementById('invoice-client-select');
const newInvoiceDescriptionInput = document.getElementById('new-invoice-description');
const newInvoiceAmountInput = document.getElementById('new-invoice-amount');
const newInvoiceDueDateInput = document.getElementById('new-invoice-due-date');
const addInvoiceBtn = document.getElementById('add-invoice-btn');
const pendingInvoicesListUl = document.getElementById('pending-invoices-list');
const paidInvoicesListUl = document.getElementById('paid-invoices-list');

// --- DOM Elements for Reporting & Analytics ---
const statTotalClients = document.getElementById('stat-total-clients');
const statTotalTasks = document.getElementById('stat-total-tasks');
const statCompletedTasks = document.getElementById('stat-completed-tasks');
const statTotalBilled = document.getElementById('stat-total-billed');
const statTotalReceived = document.getElementById('stat-total-received');
const statOutstandingAmount = document.getElementById('stat-outstanding-amount');


// --- Utility Functions ---
function getUserId() {
    return auth.currentUser ? auth.currentUser.uid : null;
}

function formatDate(timestamp) {
    if (!timestamp) return 'N/A';
    // Firestore timestamp needs to be converted to a Date object
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

// --- Feature 1: Freelancer Login/Logout ---

// Firebase Authentication State Listener
auth.onAuthStateChanged(user => {
    if (user) {
        authSection.classList.add('hidden');
        dashboardSection.classList.remove('hidden');
        userEmailSpan.textContent = user.email;
        authMessage.textContent = '';
        loadInitialDashboardData(); // Load all data for logged-in user
    } else {
        authSection.classList.remove('hidden');
        dashboardSection.classList.add('hidden');
        resetDashboardUI(); // Clear UI when logged out
    }
});

// Event Listener for Login Button
loginBtn.addEventListener('click', async () => {
    const email = emailInput.value;
    const password = passwordInput.value;
    try {
        await auth.signInWithEmailAndPassword(email, password);
        authMessage.textContent = '';
        console.log('User logged in!');
    } catch (error) {
        authMessage.textContent = error.message;
        console.error('Login error:', error);
    }
});

// Event Listener for Register Button
registerBtn.addEventListener('click', async () => {
    const email = emailInput.value;
    const password = passwordInput.value;
    try {
        await auth.createUserWithEmailAndPassword(email, password);
        authMessage.textContent = 'Registration successful! You are now logged in.';
        console.log('User registered!');
    } catch (error) {
        authMessage.textContent = error.message;
        console.error('Registration error:', error);
    }
});

// Event Listener for Logout Button
logoutBtn.addEventListener('click', async () => {
    try {
        await auth.signOut();
        console.log('User logged out!');
        emailInput.value = '';
        passwordInput.value = '';
    } catch (error) {
        console.error('Logout error:', error);
    }
});

// Resets all UI elements when user logs out
function resetDashboardUI() {
    clientListUl.innerHTML = '';
    notesListUl.innerHTML = '';
    notesManagerSection.classList.add('hidden');
    currentSelectedClientId = null;
    allClientsData = [];

    pendingTasksListUl.innerHTML = '';
    completedTasksListUl.innerHTML = '';
    taskClientSelect.innerHTML = '<option value="">Select Client (Optional)</option>';

    pendingInvoicesListUl.innerHTML = '';
    paidInvoicesListUl.innerHTML = '';
    invoiceClientSelect.innerHTML = '<option value="">Select Client</option>';

    // Clear reporting stats
    statTotalClients.textContent = '-';
    statTotalTasks.textContent = '-';
    statCompletedTasks.textContent = '-';
    statTotalBilled.textContent = '-';
    statTotalReceived.textContent = '-';
    statOutstandingAmount.textContent = '-';

    // Reset tabs
    tabButtons.forEach(btn => btn.classList.remove('active'));
    tabContents.forEach(content => content.classList.add('hidden'));
    document.querySelector('.tab-btn[data-tab="clients"]').classList.add('active');
    document.getElementById('clients-tab').classList.remove('hidden');
}


// --- Tab Navigation ---
tabButtons.forEach(button => {
    button.addEventListener('click', () => {
        const tab = button.dataset.tab;

        // Deactivate all buttons and hide all content
        tabButtons.forEach(btn => btn.classList.remove('active'));
        tabContents.forEach(content => content.classList.add('hidden'));

        // Activate clicked button and show relevant content
        button.classList.add('active');
        document.getElementById(`${tab}-tab`).classList.remove('hidden');

        // Load data specific to the tab when it's opened
        const userId = getUserId();
        if (userId) {
            if (tab === 'clients') {
                loadClients(userId);
            } else if (tab === 'tasks') {
                populateClientDropdown(taskClientSelect, true);
                loadTasks(userId);
            } else if (tab === 'billing') {
                populateClientDropdown(invoiceClientSelect, false);
                loadInvoices(userId);
            }
            else if (tab === 'reporting') {
                generateReports(userId);
            }
        }
    });
});

// Initial load for dashboard
async function loadInitialDashboardData() {
    const userId = getUserId();
    if (userId) {
        await loadClients(userId); // Always load clients first as they are needed for dropdowns
        // Select the "Clients" tab by default
        document.querySelector('.tab-btn[data-tab="clients"]').click();
    }
}


// --- Feature 2: Client Management (Add, View, Select) & Notes ---

// Function to Load Clients from Firestore for the current user
async function loadClients(userId) {
    clientListUl.innerHTML = ''; // Clear existing list to prevent duplicates
    const clientsRef = db.collection('users').doc(userId).collection('clients');
    const snapshot = await clientsRef.orderBy('createdAt', 'desc').get();

    allClientsData = []; // Clear previous client data for dropdowns

    if (snapshot.empty) {
        const li = document.createElement('li');
        li.textContent = "No clients added yet.";
        clientListUl.appendChild(li);
    } else {
        snapshot.forEach(doc => {
            const client = { id: doc.id, name: doc.data().name };
            allClientsData.push(client); // Store client data
            addClientToDOM(client.id, client.name);
        });
    }

    // If a client was previously selected and still exists, re-select it
    if (currentSelectedClientId && document.querySelector(`li[data-client-id="${currentSelectedClientId}"]`)) {
        document.querySelector(`li[data-client-id="${currentSelectedClientId}"]`).classList.add('selected-client');
        notesManagerSection.classList.remove('hidden');
        currentClientNameSpan.textContent = currentSelectedClientName;
        loadNotes(userId, currentSelectedClientId);
    } else {
        notesManagerSection.classList.add('hidden');
        currentSelectedClientId = null;
        currentSelectedClientName = '';
    }
}

// Function to add a client entry to the DOM
function addClientToDOM(clientId, clientName) {
    const li = document.createElement('li');
    li.dataset.clientId = clientId;
    li.innerHTML = `
        <span>${clientName}</span>
        <button class="select-client-btn btn btn-info">Select</button>
    `;
    clientListUl.prepend(li);

    li.querySelector('.select-client-btn').addEventListener('click', () => {
        selectClient(clientId, clientName);
    });
}

// Event Listener for Add Client Button
addClientBtn.addEventListener('click', async () => {
    const clientName = newClientNameInput.value.trim();
    const user = auth.currentUser;

    if (clientName && user) {
        try {
            const docRef = await db.collection('users').doc(user.uid).collection('clients').add({
                name: clientName,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log("Client added with ID: ", docRef.id);
            addClientToDOM(docRef.id, clientName);
            allClientsData.push({ id: docRef.id, name: clientName }); // Update stored client data
            newClientNameInput.value = '';
        } catch (error) {
            console.error("Error adding client: ", error);
        }
    } else if (!clientName) {
        alert("Client name cannot be empty!");
    }
});

// Function to handle client selection
function selectClient(clientId, clientName) {
    document.querySelectorAll('#client-list li').forEach(item => {
        item.classList.remove('selected-client');
    });
    document.querySelector(`li[data-client-id="${clientId}"]`).classList.add('selected-client');

    currentSelectedClientId = clientId;
    currentSelectedClientName = clientName;
    currentClientNameSpan.textContent = clientName;
    notesManagerSection.classList.remove('hidden');
    loadNotes(getUserId(), clientId);
    console.log(`Client selected: ${clientName} (${clientId})`);
}

// Function to Load Notes from Firestore for the selected client
async function loadNotes(userId, clientId) {
    notesListUl.innerHTML = '';
    const notesRef = db.collection('users').doc(userId).collection('clients').doc(clientId).collection('notes');
    const snapshot = await notesRef.orderBy('createdAt', 'desc').get();

    if (snapshot.empty) {
        const li = document.createElement('li');
        li.textContent = "No notes yet for this client.";
        notesListUl.appendChild(li);
    } else {
        snapshot.forEach(doc => {
            addNoteToDOM(doc.data().text, doc.data().createdAt);
        });
    }
}

// Function to add a note entry to the DOM
function addNoteToDOM(noteText, timestamp) {
    const li = document.createElement('li');
    li.innerHTML = `
        <div>${noteText}</div>
        <small>${formatDate(timestamp)}</small>
    `;
    notesListUl.prepend(li);
}

// Event Listener for Add Note Button
addNoteBtn.addEventListener('click', async () => {
    const noteText = noteInput.value.trim();
    const user = auth.currentUser;

    if (noteText && user && currentSelectedClientId) {
        try {
            await db.collection('users').doc(user.uid).collection('clients').doc(currentSelectedClientId).collection('notes').add({
                text: noteText,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log("Note added!");
            addNoteToDOM(noteText, new Date());
            noteInput.value = '';
        } catch (error) {
            console.error("Error adding note: ", error);
        }
    } else if (!currentSelectedClientId) {
        alert("Please select a client first before adding a note!");
    } else if (!noteText) {
        alert("Note cannot be empty!");
    }
});


// --- Helper for Populating Client Dropdowns ---
function populateClientDropdown(selectElement, optional) {
    selectElement.innerHTML = ''; // Clear existing options
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = optional ? 'Select Client (Optional)' : 'Select Client';
    selectElement.appendChild(defaultOption);

    allClientsData.forEach(client => {
        const option = document.createElement('option');
        option.value = client.id;
        option.textContent = client.name;
        selectElement.appendChild(option);
    });
}


// --- Feature 3: Task Management ---

// Function to Load Tasks from Firestore
async function loadTasks(userId) {
    pendingTasksListUl.innerHTML = '';
    completedTasksListUl.innerHTML = '';
    const tasksRef = db.collection('users').doc(userId).collection('tasks');
    const snapshot = await tasksRef.orderBy('createdAt', 'desc').get();

    if (snapshot.empty) {
        pendingTasksListUl.innerHTML = '<li>No pending tasks.</li>';
        completedTasksListUl.innerHTML = '<li>No completed tasks.</li>';
    } else {
        const pendingFragment = document.createDocumentFragment();
        const completedFragment = document.createDocumentFragment();

        snapshot.forEach(doc => {
            const task = { id: doc.id, ...doc.data() };
            const li = document.createElement('li');
            li.dataset.taskId = task.id;

            const clientName = allClientsData.find(c => c.id === task.clientId)?.name || 'No Client';
            const dueDateText = task.dueDate ? `Due: ${task.dueDate}` : 'No Due Date';

            if (task.completed) {
                li.innerHTML = `
                    <span>${task.description} (<small>${clientName}</small>)</span>
                    <small>Completed: ${formatDate(task.completedAt)}</small>
                `;
                completedFragment.appendChild(li);
            } else {
                li.innerHTML = `
                    <span>${task.description} (<small>${clientName}, ${dueDateText}</small>)</span>
                    <button class="complete-task-btn btn btn-success">Complete</button>
                `;
                li.querySelector('.complete-task-btn').addEventListener('click', () => markTaskComplete(userId, task.id));
                pendingFragment.appendChild(li);
            }
        });

        pendingTasksListUl.appendChild(pendingFragment);
        completedTasksListUl.appendChild(completedFragment);

        if (pendingTasksListUl.children.length === 0) pendingTasksListUl.innerHTML = '<li>No pending tasks.</li>';
        if (completedTasksListUl.children.length === 0) completedTasksListUl.innerHTML = '<li>No completed tasks.</li>';
    }
}

// Event Listener for Add Task Button
addTaskBtn.addEventListener('click', async () => {
    const description = newTaskDescriptionInput.value.trim();
    const clientId = taskClientSelect.value || null; // Can be null
    const dueDate = newTaskDueDateInput.value || null; // Can be null
    const user = getUserId();

    if (description && user) {
        try {
            await db.collection('users').doc(user).collection('tasks').add({
                description,
                clientId,
                dueDate, // Store as YYYY-MM-DD string
                completed: false,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log("Task added!");
            newTaskDescriptionInput.value = '';
            newTaskDueDateInput.value = '';
            taskClientSelect.value = '';
            loadTasks(user); // Reload tasks to update lists
        } catch (error) {
            console.error("Error adding task: ", error);
        }
    } else {
        alert("Task description cannot be empty!");
    }
});

// Function to mark a task as complete
async function markTaskComplete(userId, taskId) {
    try {
        await db.collection('users').doc(userId).collection('tasks').doc(taskId).update({
            completed: true,
            completedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log(`Task ${taskId} marked as complete.`);
        loadTasks(userId); // Reload tasks to move it to completed list
    } catch (error) {
        console.error("Error marking task complete: ", error);
    }
}


// --- Feature 4: Billing & Invoicing ---

// Function to Load Invoices from Firestore
async function loadInvoices(userId) {
    pendingInvoicesListUl.innerHTML = '';
    paidInvoicesListUl.innerHTML = '';
    const invoicesRef = db.collection('users').doc(userId).collection('invoices');
    const snapshot = await invoicesRef.orderBy('createdAt', 'desc').get();

    if (snapshot.empty) {
        pendingInvoicesListUl.innerHTML = '<li>No pending invoices.</li>';
        paidInvoicesListUl.innerHTML = '<li>No paid invoices.</li>';
    } else {
        const pendingFragment = document.createDocumentFragment();
        const paidFragment = document.createDocumentFragment();

        snapshot.forEach(doc => {
            const invoice = { id: doc.id, ...doc.data() };
            const li = document.createElement('li');
            li.dataset.invoiceId = invoice.id;

            const clientName = allClientsData.find(c => c.id === invoice.clientId)?.name || 'Unknown Client';
            const dueDate = invoice.dueDate || 'N/A';
            const amount = formatCurrency(invoice.amount);

            li.innerHTML = `
                <div class="invoice-details">
                    <span>${invoice.description}</span>
                    <small>Client: ${clientName} | Amount: ${amount} | Due: ${dueDate}</small>
                </div>
            `;

            if (invoice.status === 'Paid') {
                li.innerHTML += `<small>Paid on: ${formatDate(invoice.paidAt)}</small>`;
                paidFragment.appendChild(li);
            } else { // Assuming 'Pending' or 'Overdue'
                li.innerHTML += `<button class="mark-paid-btn btn btn-info">Mark Paid</button>`;
                li.querySelector('.mark-paid-btn').addEventListener('click', () => markInvoicePaid(userId, invoice.id, invoice.amount));
                pendingFragment.appendChild(li);
            }
        });

        pendingInvoicesListUl.appendChild(pendingFragment);
        paidInvoicesListUl.appendChild(paidFragment);

        if (pendingInvoicesListUl.children.length === 0) pendingInvoicesListUl.innerHTML = '<li>No pending invoices.</li>';
        if (paidInvoicesListUl.children.length === 0) paidInvoicesListUl.innerHTML = '<li>No paid invoices.</li>';
    }
}

// Event Listener for Create Invoice Button
addInvoiceBtn.addEventListener('click', async () => {
    const clientId = invoiceClientSelect.value;
    const description = newInvoiceDescriptionInput.value.trim();
    const amount = parseFloat(newInvoiceAmountInput.value);
    const dueDate = newInvoiceDueDateInput.value; // YYYY-MM-DD string
    const user = getUserId();

    if (!clientId || !description || isNaN(amount) || amount <= 0 || !dueDate) {
        alert("Please fill all invoice details correctly.");
        return;
    }

    if (user) {
        try {
            await db.collection('users').doc(user).collection('invoices').add({
                clientId,
                description,
                amount,
                dueDate,
                status: 'Pending', // Initial status
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log("Invoice created!");
            newInvoiceDescriptionInput.value = '';
            newInvoiceAmountInput.value = '';
            newInvoiceDueDateInput.value = '';
            invoiceClientSelect.value = '';
            loadInvoices(user); // Reload invoices
        } catch (error) {
            console.error("Error creating invoice: ", error);
        }
    }
});

// Function to mark an invoice as paid
async function markInvoicePaid(userId, invoiceId, amount) {
    const confirmation = confirm(`Are you sure you want to mark this invoice of ${formatCurrency(amount)} as paid?`);
    if (!confirmation) return;

    try {
        await db.collection('users').doc(userId).collection('invoices').doc(invoiceId).update({
            status: 'Paid',
            paidAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log(`Invoice ${invoiceId} marked as paid.`);
        loadInvoices(userId); // Reload invoices to move it to paid list
    } catch (error) {
        console.error("Error marking invoice paid: ", error);
    }
}


// --- Feature 6: Reporting & Analytics ---

async function generateReports(userId) {
    if (!userId) return;

    // Fetch all necessary data
    const clientsSnapshot = await db.collection('users').doc(userId).collection('clients').get();
    const tasksSnapshot = await db.collection('users').doc(userId).collection('tasks').get();
    const invoicesSnapshot = await db.collection('users').doc(userId).collection('invoices').get();

    // 1. Total Clients
    statTotalClients.textContent = clientsSnapshot.size;

    // 2. Total Tasks & Completed Tasks
    let totalTasks = 0;
    let completedTasks = 0;
    tasksSnapshot.forEach(doc => {
        totalTasks++;
        if (doc.data().completed) {
            completedTasks++;
        }
    });
    statTotalTasks.textContent = totalTasks;
    statCompletedTasks.textContent = completedTasks;

    // 3. Total Billed, Total Received, Outstanding Amount
    let totalBilled = 0;
    let totalReceived = 0;
    invoicesSnapshot.forEach(doc => {
        const invoice = doc.data();
        totalBilled += invoice.amount || 0;
        if (invoice.status === 'Paid') {
            totalReceived += invoice.amount || 0;
        }
    });
    const outstandingAmount = totalBilled - totalReceived;

    statTotalBilled.textContent = formatCurrency(totalBilled);
    statTotalReceived.textContent = formatCurrency(totalReceived);
    statOutstandingAmount.textContent = formatCurrency(outstandingAmount);

    console.log("Reports generated.");
}

// Initial call to set up the dashboard when the page loads (if user is already authenticated)
// auth.onAuthStateChanged will handle the initial display.