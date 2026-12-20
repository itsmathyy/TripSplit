
const API = "https://tripsplit-b2s1.onrender.com/api";

let currentTripId = null;
let participants = [];
let expenses = [];
let settlements = [];

async function loadTripData(tripId) {
    try {
        const [participantResponse, expenseResponse, settlementResponse] =
            await Promise.all([
                fetch(`${API}/participants/${tripId}`),
                fetch(`${API}/expenses/${tripId}`),
                fetch(`${API}/settlements/${tripId}`)
            ]);

        const participantData = await participantResponse.json();
        const expenseData = await expenseResponse.json();
        const settlementData = await settlementResponse.json();

        if (!participantResponse.ok) throw new Error(participantData.error);
        if (!expenseResponse.ok) throw new Error(expenseData.error);
        if (!settlementResponse.ok) throw new Error(settlementData.error);

        participants = participantData.map(person => ({
            id: person.id,
            name: person.name
        }));

        settlements = settlementData;

        expenses = expenseData.map(expense => {
            const splits = expense.expense_splits.map(split => ({
                participant: participants.findIndex(
                    person => person.id === split.participant_id
                ),
                share: Number(split.share_paise)
            }));

            return {
                name: expense.description,
                amount: Number(expense.amount_paise),
                payer: participants.findIndex(
                    person => person.id === expense.paid_by
                ),
                participants: splits.map(split => split.participant),
                splits
            };
        });

        updateParticipants();
        updateExpenses();
        updateDashboard();
        updateBalances();

    } catch (error) {
        alert("Error loading trip: " + error.message);
    }
}

async function createTrip() {
    const tripName = document.getElementById("tripName").value.trim();

    if (!tripName) {
        alert("Please enter a trip name");
        return;
    }

    try {
        const response = await fetch(`${API}/trips`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: tripName })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        currentTripId = data.id;

        localStorage.setItem("currentTripId", data.id);
        localStorage.setItem("currentTripName", data.name);

        participants = [];
        expenses = [];
        settlements = [];

        document.getElementById("tripTitle").textContent = data.name;
        document.getElementById("tripName").value = "";

        updateParticipants();
        updateDashboard();
        updateExpenses();
        updateBalances();

        alert("Trip created successfully!");

    } catch (error) {
        alert("Error creating trip: " + error.message);
    }
}

async function addParticipant() {
    const name = document.getElementById("friendName").value.trim();

    if (!currentTripId) {
        alert("Create a trip first");
        return;
    }

    if (!name) {
        alert("Enter a friend's name");
        return;
    }

    if (participants.some(person =>
        person.name.toLowerCase() === name.toLowerCase()
    )) {
        alert("This participant already exists");
        return;
    }

    try {
        const response = await fetch(`${API}/participants`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                trip_id: currentTripId,
                name
            })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        participants.push({
            id: data.id,
            name: data.name
        });

        document.getElementById("friendName").value = "";

        updateParticipants();
        updateDashboard();
        updateBalances();

    } catch (error) {
        alert("Error adding participant: " + error.message);
    }
}

function updateParticipants() {
    const list = document.getElementById("participantList");
    const payer = document.getElementById("paidBy");
    const splitArea = document.getElementById("splitParticipants");

    list.innerHTML = "";
    payer.innerHTML = '<option value="">Select payer</option>';
    splitArea.innerHTML = "";

    participants.forEach((person, index) => {
        const li = document.createElement("li");
        li.textContent = person.name;
        list.appendChild(li);

        const option = document.createElement("option");
        option.value = index;
        option.textContent = person.name;
        payer.appendChild(option);

        const label = document.createElement("label");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.value = index;
        checkbox.checked = true;

        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(person.name));
        splitArea.appendChild(label);
    });
}

async function addExpense() {
    const name = document.getElementById("expenseName").value.trim();
    const amount = Number(document.getElementById("expenseAmount").value);
    const payer = document.getElementById("paidBy").value;

    const selected = Array.from(
        document.querySelectorAll("#splitParticipants input:checked")
    ).map(input => Number(input.value));

    if (!currentTripId) {
        alert("Create a trip first");
        return;
    }

    if (participants.length === 0) {
        alert("Add participants first");
        return;
    }

    if (!name || !Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid expense name and amount");
        return;
    }

    if (payer === "") {
        alert("Select who paid");
        return;
    }

    if (selected.length === 0) {
        alert("Select at least one participant");
        return;
    }

    const amountPaise = Math.round(amount * 100);
    const baseShare = Math.floor(amountPaise / selected.length);
    const remainder = amountPaise % selected.length;

    const splits = selected.map((index, position) => ({
        participant_id: participants[index].id,
        share_paise: baseShare + (position < remainder ? 1 : 0)
    }));

    try {
        const response = await fetch(`${API}/expenses`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                trip_id: currentTripId,
                description: name,
                amount_paise: amountPaise,
                paid_by: participants[Number(payer)].id,
                splits
            })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        expenses.push({
            name,
            amount: amountPaise,
            payer: Number(payer),
            participants: selected,
            splits: splits.map((split, index) => ({
                participant: selected[index],
                share: split.share_paise
            }))
        });

        document.getElementById("expenseName").value = "";
        document.getElementById("expenseAmount").value = "";

        updateExpenses();
        updateDashboard();
        updateBalances();

        alert("Expense saved successfully!");

    } catch (error) {
        alert("Error adding expense: " + error.message);
    }
}

function formatMoney(paise) {
    return "₹" + (paise / 100).toFixed(2);
}

function updateExpenses() {
    const list = document.getElementById("expenseList");
    list.innerHTML = "";

    if (expenses.length === 0) {
        list.textContent = "No expenses added yet.";
        return;
    }

    expenses.forEach(expense => {
        const item = document.createElement("div");
        item.className = "expense-item";

        const people = expense.participants
            .map(index => participants[index]?.name || "Unknown")
            .join(", ");

        item.textContent =
            expense.name + " - " +
            formatMoney(expense.amount) +
            " | Paid by: " +
            (participants[expense.payer]?.name || "Unknown") +
            " | Split between: " + people;

        list.appendChild(item);
    });
}

function calculateBalances() {
    const balances = participants.map(() => 0);

    expenses.forEach(expense => {
        if (expense.payer < 0) return;

        balances[expense.payer] += expense.amount;

        expense.splits.forEach(split => {
            if (split.participant >= 0) {
                balances[split.participant] -= split.share;
            }
        });
    });

    settlements.forEach(payment => {
        const from = participants.findIndex(
            person => person.id === payment.from_participant
        );

        const to = participants.findIndex(
            person => person.id === payment.to_participant
        );

        if (from >= 0 && to >= 0) {
            const amount = Number(payment.amount_paise);
            balances[from] += amount;
            balances[to] -= amount;
        }
    });

    return balances;
}

function updateDashboard() {
    const total = expenses.reduce(
        (sum, expense) => sum + expense.amount, 0
    );

    document.getElementById("totalSpent").textContent = formatMoney(total);
    document.getElementById("participantCount").textContent = participants.length;
    document.getElementById("expenseCount").textContent = expenses.length;

    const breakdown = document.getElementById("breakdownList");
    breakdown.innerHTML = "";

    if (participants.length === 0) {
        breakdown.textContent = "Add participants to see the breakdown.";
        return;
    }

    const balances = participants.map(() => ({
        paid: 0,
        share: 0
    }));

    expenses.forEach(expense => {
        if (expense.payer >= 0) {
            balances[expense.payer].paid += expense.amount;
        }

        expense.splits.forEach(split => {
            if (split.participant >= 0) {
                balances[split.participant].share += split.share;
            }
        });
    });

    const netBalances = calculateBalances();

    participants.forEach((person, index) => {
        const item = document.createElement("div");
        item.className = "breakdown-item";

        const net = netBalances[index];

        item.innerHTML = `
            <h3>${person.name}</h3>
            <p>Paid: ${formatMoney(balances[index].paid)}</p>
            <p>Actual share: ${formatMoney(balances[index].share)}</p>
            <strong>
                ${net >= 0 ? "Gets back: " : "Owes: "}
                ${formatMoney(Math.abs(net))}
            </strong>
        `;

        breakdown.appendChild(item);
    });
}

function updateBalances() {
    const list = document.getElementById("balanceList");
    list.innerHTML = "";

    if (participants.length === 0) {
        list.textContent = "Add participants and expenses to see balances.";
        document.getElementById("settlementList").textContent = "No settlements yet.";
        return;
    }

    const balances = calculateBalances();

    participants.forEach((person, index) => {
        const item = document.createElement("div");
        item.className = "balance-item";

        const balance = balances[index];

        if (balance > 0) {
            item.textContent = person.name + " gets back " + formatMoney(balance);
        } else if (balance < 0) {
            item.textContent = person.name + " owes " + formatMoney(-balance);
        } else {
            item.textContent = person.name + " is settled";
        }

        list.appendChild(item);
    });

    updateSettlements(balances);
}

function updateSettlements(balances) {
    const list = document.getElementById("settlementList");
    list.innerHTML = "";

    const debtors = [];
    const creditors = [];

    balances.forEach((balance, index) => {
        if (balance < 0) {
            debtors.push({ index, amount: -balance });
        } else if (balance > 0) {
            creditors.push({ index, amount: balance });
        }
    });

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
        const amount = Math.min(debtors[i].amount, creditors[j].amount);

        const from = debtors[i].index;
        const to = creditors[j].index;

        const item = document.createElement("div");
        item.className = "settlement-item";

        item.appendChild(document.createTextNode(
            participants[from].name + " pays " +
            participants[to].name + " " +
            formatMoney(amount) + " "
        ));

        const button = document.createElement("button");
        button.textContent = "Mark Paid";
        button.addEventListener("click", () => recordSettlement(from, to, amount));

        item.appendChild(button);
        list.appendChild(item);

        debtors[i].amount -= amount;
        creditors[j].amount -= amount;

        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;
    }

    if (list.innerHTML === "") {
        list.textContent = "Everyone is settled!";
    }
}

async function recordSettlement(from, to, suggestedAmount) {
    const entered = prompt(
        "Enter amount paid (₹):",
        (suggestedAmount / 100).toFixed(2)
    );

    if (entered === null) return;

    const amount = Number(entered);

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid payment amount.");
        return;
    }

    const amountPaise = Math.round(amount * 100);

    if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0 ||
        amountPaise > suggestedAmount
    ) {
        alert("Enter an amount up to " + formatMoney(suggestedAmount));
        return;
    }

    try {
        const response = await fetch(`${API}/settlements`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                trip_id: currentTripId,
                from_participant: participants[from].id,
                to_participant: participants[to].id,
                amount_paise: amountPaise
            })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        settlements.push(data);

        updateBalances();
        updateDashboard();

        alert("Payment recorded successfully!");

    } catch (error) {
        alert("Error recording payment: " + error.message);
    }
}

async function restoreTrip() {
    try {
        let savedTripId = localStorage.getItem("currentTripId");
        let savedTripName = localStorage.getItem("currentTripName");

        const response = await fetch(`${API}/trips`);
        const trips = await response.json();

        if (!response.ok) throw new Error("Could not load trips");

        if (!savedTripId) {
            if (trips.length === 0) return;

            const trip = trips[trips.length - 1];
            savedTripId = trip.id;
            savedTripName = trip.name;

        } else if (!savedTripName) {
            const trip = trips.find(item => item.id === savedTripId);
            savedTripName = trip ? trip.name : "My Trip";
        }

        localStorage.setItem("currentTripId", savedTripId);
        localStorage.setItem("currentTripName", savedTripName);

        currentTripId = savedTripId;
        document.getElementById("tripTitle").textContent = savedTripName;

        await loadTripData(savedTripId);

    } catch (error) {
        alert("Error restoring trip: " + error.message);
    }
}

restoreTrip();
