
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

    if (error) return res.status(500).json({ error: error.message });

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

    if (error) return res.status(500).json({ error: error.message });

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

    if (error) return res.status(500).json({ error: error.message });

    res.status(201).json(data);
});

app.get("/api/participants/:trip_id", async (req, res) => {
    const { data, error } = await supabase
        .from("participants")
        .select("*")
        .eq("trip_id", req.params.trip_id);

    if (error) return res.status(500).json({ error: error.message });

    res.json(data);
});

app.post("/api/expenses", async (req, res) => {
    const { trip_id, description, amount_paise, paid_by, splits } = req.body;

    if (
        !trip_id ||
        !description ||
        !paid_by ||
        !Array.isArray(splits) ||
        splits.length === 0 ||
        !Number.isSafeInteger(amount_paise) ||
        amount_paise <= 0
    ) {
        return res.status(400).json({ error: "Invalid expense details" });
    }

    const totalShares = splits.reduce(
        (sum, split) => sum + split.share_paise, 0
    );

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
        .insert([{ trip_id, description, amount_paise, paid_by }])
        .select()
        .single();

    if (error) return res.status(500).json({ error: error.message });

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

    if (error) return res.status(500).json({ error: error.message });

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
        !trip_id ||
        !from_participant ||
        !to_participant ||
        from_participant === to_participant ||
        !Number.isSafeInteger(amount_paise) ||
        amount_paise <= 0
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

app.get("/api/restaurant-items/:trip_id", async (req, res) => {
    const { data, error } = await supabase
        .from("restaurant_bill_items")
        .select(`
            *,
            restaurant_item_splits (
                participant_id,
                share_paise
            )
        `)
        .eq("trip_id", req.params.trip_id);

    if (error) return res.status(500).json({ error: error.message });

    res.json(data);
});

app.post("/api/restaurant-items", async (req, res) => {
    const { trip_id, paid_by, description, items } = req.body;

    if (
        !trip_id ||
        !paid_by ||
        !Array.isArray(items) ||
        items.length === 0
    ) {
        return res.status(400).json({ error: "Invalid restaurant bill details" });
    }

    for (const item of items) {
        if (
            !item.description ||
            !Number.isSafeInteger(item.base_amount_paise) ||
            item.base_amount_paise <= 0 ||
            typeof item.gst_rate !== "number" ||
            !Number.isFinite(item.gst_rate) ||
            item.gst_rate < 0 ||
            item.gst_rate > 100 ||
            !Array.isArray(item.participant_ids) ||
            item.participant_ids.length === 0 ||
            new Set(item.participant_ids).size !== item.participant_ids.length
        ) {
            return res.status(400).json({ error: "Invalid restaurant item details" });
        }
    }

    const participantIds = [
        ...new Set([
            paid_by,
            ...items.flatMap(item => item.participant_ids)
        ])
    ];

    const { data: validParticipants, error: participantError } = await supabase
        .from("participants")
        .select("id")
        .eq("trip_id", trip_id)
        .in("id", participantIds);

    if (participantError) {
        return res.status(500).json({ error: participantError.message });
    }

    if (validParticipants.length !== participantIds.length) {
        return res.status(400).json({ error: "Invalid participant for this trip" });
    }

    const calculatedItems = items.map(item => {
        const gstAmount = Math.round(
            item.base_amount_paise * item.gst_rate / 100
        );

        return {
            description: item.description.trim(),
            base_amount_paise: item.base_amount_paise,
            gst_rate: item.gst_rate,
            gst_amount_paise: gstAmount,
            total_amount_paise: item.base_amount_paise + gstAmount,
            participant_ids: item.participant_ids
        };
    });

    const totalAmount = calculatedItems.reduce(
        (sum, item) => sum + item.total_amount_paise, 0
    );

    if (!Number.isSafeInteger(totalAmount) || totalAmount <= 0) {
        return res.status(400).json({ error: "Restaurant bill total is invalid" });
    }

    const participantTotals = {};

    calculatedItems.forEach(item => {
        const count = item.participant_ids.length;
        const baseShare = Math.floor(item.total_amount_paise / count);
        const remainder = item.total_amount_paise % count;

        item.participant_ids.forEach((id, index) => {
            participantTotals[id] = (participantTotals[id] || 0) +
                baseShare + (index < remainder ? 1 : 0);
        });
    });

    const { data: expense, error: expenseError } = await supabase
        .from("expenses")
        .insert([{
            trip_id,
            description: description || "Restaurant bill",
            amount_paise: totalAmount,
            paid_by
        }])
        .select()
        .single();

    if (expenseError) {
        return res.status(500).json({ error: expenseError.message });
    }

    const itemRecords = calculatedItems.map(item => ({
        trip_id,
        expense_id: expense.id,
        description: item.description,
        base_amount_paise: item.base_amount_paise,
        gst_rate: item.gst_rate,
        gst_amount_paise: item.gst_amount_paise,
        total_amount_paise: item.total_amount_paise
    }));

    const { data: savedItems, error: itemError } = await supabase
        .from("restaurant_bill_items")
        .insert(itemRecords)
        .select();

    if (itemError) {
        await supabase.from("expenses").delete().eq("id", expense.id);
        return res.status(500).json({ error: itemError.message });
    }

    const itemSplits = [];

    savedItems.forEach((savedItem, index) => {
        const ids = calculatedItems[index].participant_ids;
        const baseShare = Math.floor(savedItem.total_amount_paise / ids.length);
        const remainder = savedItem.total_amount_paise % ids.length;

        ids.forEach((id, position) => {
            itemSplits.push({
                trip_id,
                item_id: savedItem.id,
                participant_id: id,
                share_paise: baseShare + (position < remainder ? 1 : 0)
            });
        });
    });

    const { error: itemSplitError } = await supabase
        .from("restaurant_item_splits")
        .insert(itemSplits);

    if (itemSplitError) {
        await supabase.from("expenses").delete().eq("id", expense.id);
        return res.status(500).json({ error: itemSplitError.message });
    }

    const expenseSplits = Object.entries(participantTotals).map(
        ([participant_id, share_paise]) => ({
            trip_id,
            expense_id: expense.id,
            participant_id,
            share_paise
        })
    );

    const { error: expenseSplitError } = await supabase
        .from("expense_splits")
        .insert(expenseSplits);

    if (expenseSplitError) {
        await supabase.from("expenses").delete().eq("id", expense.id);
        return res.status(500).json({ error: expenseSplitError.message });
    }

    res.status(201).json({
        expense,
        items: savedItems,
        total_amount_paise: totalAmount,
        participant_splits: expenseSplits
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`TripSplit server running on port ${PORT}`);
});
