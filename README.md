# ✈️ TripSplit – Travel Expense Manager

**Split expenses. Track spending. Travel together.**

TripSplit is a full-stack travel expense management application that helps groups of friends track shared expenses, calculate individual balances, split restaurant bills with different GST rates, and settle payments fairly.

## 🌐 Live Demo

- **Frontend:** https://tripsplit-1-kifm.onrender.com
- **Backend:** https://tripsplit-b2s1.onrender.com
- **GitHub:** https://github.com/itsmathyy/TripSplit

## ✨ Features

### 1. Trip Management
- Create and manage trips.
- Add participants to a trip.
- Store trip information persistently.

### 2. Expense Management
- Record expenses with descriptions and amounts.
- Select who paid for each expense.
- Split expenses equally or among selected participants.
- View complete expense history.

### 3. Expense Dashboard
- View total trip spending.
- Track the number of participants and expenses.
- Compare the amount paid against each participant's actual share.
- Calculate individual balances.

### 4. Smart Settlement Suggestions
- Calculate who owes money and who should receive money.
- Generate settlement suggestions using a minimum-transfer approach.
- Reduce the number of transactions needed to settle group expenses.

### 5. Partial Settlement Tracking
- Record repayments between participants.
- Support partial payments.
- Automatically update outstanding balances after payments.

### 6. Restaurant Bill Splitting
- Add individual restaurant bill items.
- Assign different GST rates to different items.
- Select the participants who shared each item.
- Calculate GST for every item.
- Distribute item totals among the selected participants.
- Calculate the complete restaurant bill.

### 7. Accurate Money Calculations
- Store monetary values in integer paise.
- Calculate GST and expense shares using integer arithmetic.
- Distribute remaining paise to avoid rounding discrepancies.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| HTML | Application structure |
| CSS | Styling and responsive interface |
| JavaScript | Frontend functionality and calculations |
| Node.js | Backend runtime |
| Express.js | REST API |
| Supabase | PostgreSQL database |
| Render | Frontend and backend deployment |
| Git & GitHub | Version control |

## 🏗️ Project Structure

```text
TripSplit/
│
├── index.html
├── style.css
├── script.js
├── server.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## 🗄️ Database Design

TripSplit uses Supabase PostgreSQL for persistent storage.

The database contains the following tables:

| Table | Purpose |
|---|---|
| trips | Stores trip information |
| participants | Stores trip participants |
| expenses | Stores recorded expenses |
| expense_splits | Stores individual expense shares |
| settlements | Stores repayments between participants |
| restaurant_bill_items | Stores itemized restaurant bills |
| restaurant_item_splits | Stores individual restaurant item shares |

## ⚙️ Local Setup

### Prerequisites
- Node.js and npm
- Git
- A Supabase account

### 1. Clone the repository

```bash
git clone https://github.com/itsmathyy/TripSplit.git
cd TripSplit
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_SECRET_KEY=your_supabase_secret_key
```

Use your own Supabase project credentials. Never commit your `.env` file or expose secret keys.

### 4. Start the backend

```bash
node server.js
```

### 5. Start the frontend

Open `index.html` using VS Code Live Server.

The application should now be accessible locally.

## 🔄 How It Works

1. A user creates a trip.
2. Participants are added to the trip.
3. Expenses are recorded with a payer and selected participants.
4. The backend stores expenses and their individual shares in Supabase.
5. The dashboard calculates each participant's net balance.
6. Settlement suggestions identify the payments needed to settle outstanding balances.
7. Restaurant bills can be divided item by item, with GST calculated separately for each item.
8. Repayments are recorded and balances are updated accordingly.

## 🚀 Deployment

The application is deployed using Render.

- The frontend is hosted as a Render Static Site.
- The backend runs as a Render Web Service.
- Supabase provides persistent PostgreSQL storage.
- Environment variables are configured securely in the backend deployment settings.

## 🎯 Project Objective

The objective of TripSplit is to simplify shared travel expenses by providing transparent expense tracking, accurate calculations, flexible bill splitting and efficient settlement management.

Instead of manually calculating who owes whom, users can manage their group expenses through one application.

---

**Developed by Mathi**

*TripSplit – Made for better trips ✈️*
