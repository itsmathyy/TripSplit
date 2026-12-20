
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const app = express();

app.use(cors());
app.use(express.json());

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

app.get("/", (req, res) => {
    res.send("TripSplit backend is running!");
});

app.get("/api/trips", async (req, res) => {
    const { data, error } = await supabase
        .from("trips")
        .select("*");

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    res.json(data);
});

app.post("/api/trips", async (req, res) => {
    const { name } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({ error: "Trip name is required" });
    }

    const { data, error } = await supabase
        .from("trips")
        .insert([{ name: name.trim() }])
        .select()
        .single();

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    res.status(201).json(data);
});

app.post("/api/participants", async (req, res) => {
    const { trip_id, name } = req.body;

    if (!trip_id || !name || !name.trim()) {
        return res.status(400).json({ error: "Trip ID and name are required" });
    }

    const { data, error } = await supabase
        .from("participants")
        .insert([{ trip_id, name: name.trim() }])
        .select()
        .single();

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    res.status(201).json(data);
});

app.post("/api/expenses", async (req, res) => {
    const { trip_id, description, amount_paise, paid_by, splits } = req.body;

    if (!trip_id || !description || !paid_by || !Array.isArray(splits) || splits.length === 0 || !Number.isSafeInteger(amount_paise) || amount_paise <= 0) {
        return res.status(400).json({ error: "Invalid expense details" });
    }

    const totalShares = splits.reduce((sum, split) => sum + split.share_paise, 0);

    if (
        splits.some(split =>
            !split.participant_id ||
            !Number.isSafeInteger(split.share_paise) ||
            split.share_paise < 0
        ) ||
        totalShares !== amount_paise
    ) {
        return res.status(400).json({ error: "Invalid expense splits" });
    }

    const { data: expense, error } = await supabase
        .from("expenses")
        .insert([{
            trip_id,
            description,
            amount_paise,
            paid_by
        }])
        .select()
        .single();

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    const splitRecords = splits.map(split => ({
        trip_id,
        expense_id: expense.id,
        participant_id: split.participant_id,
        share_paise: split.share_paise
    }));

    const { error: splitError } = await supabase
        .from("expense_splits")
        .insert(splitRecords);

    if (splitError) {
        await supabase.from("expenses").delete().eq("id", expense.id);
        return res.status(500).json({ error: splitError.message });
    }

    res.status(201).json(expense);
});
app.get("/api/participants/:trip_id", async (req, res) => {
    const { data, error } = await supabase
        .from("participants")
        .select("*")
        .eq("trip_id", req.params.trip_id);

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    res.json(data);
});

app.get("/api/expenses/:trip_id", async (req, res) => {
    const { data, error } = await supabase
        .from("expenses")
        .select(`
            *,
            expense_splits (
                participant_id,
                share_paise
            )
        `)
        .eq("trip_id", req.params.trip_id);

    if (error) {
        return res.status(500).json({ error: error.message });
    }

    res.json(data);
});
app.get("/api/settlements/:trip_id", async (req, res) => {
    const { data, error } = await supabase
        .from("settlements")
        .select("*")
        .eq("trip_id", req.params.trip_id);

    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

app.post("/api/settlements", async (req, res) => {
    const { trip_id, from_participant, to_participant, amount_paise } = req.body;

    if (
        !trip_id || !from_participant || !to_participant ||
        from_participant === to_participant ||
        !Number.isSafeInteger(amount_paise) || amount_paise <= 0
    ) {
        return res.status(400).json({ error: "Invalid settlement details" });
    }

    const { data, error } = await supabase
        .from("settlements")
        .insert([{
            trip_id,
            from_participant,
            to_participant,
            amount_paise
        }])
        .select()
        .single();

    if (error) return res.status(500).json({ error: error.message });

    res.status(201).json(data);
});
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`TripSplit server running on port ${PORT}`);
});
