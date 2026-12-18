import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";

function parseDateRange(query) {
  const match = {};
  if (query.from || query.to) {
    match.date = {};
    if (query.from) match.date.$gte = new Date(query.from);
    if (query.to) match.date.$lte = new Date(query.to);
  }
  return match;
}

// Optional account filter. `accounts` is a comma-separated string (query
// param) or an array of account ids. Invalid ids are ignored, and if nothing
// valid is left the filter is skipped (= all accounts). The user scope is
// always enforced separately by `user: uid` in every $match.
function parseAccountMatch(accounts) {
  if (!accounts) return {};
  const list = Array.isArray(accounts) ? accounts : String(accounts).split(",");
  const ids = list
    .map((id) => String(id).trim())
    .filter((id) => /^[a-f\d]{24}$/i.test(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  return ids.length > 0 ? { account: { $in: ids } } : {};
}

export async function getSummaryData(userId, { from, to, accounts } = {}) {
  const uid = new mongoose.Types.ObjectId(userId);
  const dateMatch = parseDateRange({ from, to });
  const accountMatch = parseAccountMatch(accounts);

  const results = await Transaction.aggregate([
    { $match: { user: uid, ...dateMatch, ...accountMatch } },
    { $group: { _id: "$type", total: { $sum: "$amount" } } },
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const r of results) {
    if (r._id === "income") totalIncome = r.total;
    if (r._id === "expense") totalExpense = r.total;
  }

  return { totalIncome, totalExpense, net: totalIncome - totalExpense };
}

export async function getByCategoryData(userId, { from, to, type, accounts } = {}) {
  const uid = new mongoose.Types.ObjectId(userId);
  const dateMatch = parseDateRange({ from, to });
  const accountMatch = parseAccountMatch(accounts);
  const resolvedType = type === "income" ? "income" : "expense";

  return Transaction.aggregate([
    { $match: { user: uid, type: resolvedType, ...dateMatch, ...accountMatch } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
    { $sort: { total: -1 } },
    { $project: { _id: 0, category: "$_id", total: 1 } },
  ]);
}

// Total per bank for a period. Transactions only reference an account, so we
// join account -> bank, then group by bank (several accounts at the same bank
// merge into one total). Sorted highest first, like getByCategoryData.
export async function getByBankData(userId, { from, to, type, accounts } = {}) {
  const uid = new mongoose.Types.ObjectId(userId);
  const dateMatch = parseDateRange({ from, to });
  const accountMatch = parseAccountMatch(accounts);
  const resolvedType = type === "income" ? "income" : "expense";

  return Transaction.aggregate([
    { $match: { user: uid, type: resolvedType, ...dateMatch, ...accountMatch } },
    { $lookup: { from: "accounts", localField: "account", foreignField: "_id", as: "acc" } },
    { $unwind: "$acc" },
    { $group: { _id: "$acc.bank", total: { $sum: "$amount" } } },
    { $lookup: { from: "banks", localField: "_id", foreignField: "_id", as: "bank" } },
    { $unwind: "$bank" },
    { $sort: { total: -1 } },
    { $project: { _id: 0, bank: "$bank.name", total: 1 } },
  ]);
}

export async function getTrendData(userId, months, accounts) {
  const uid = new mongoose.Types.ObjectId(userId);
  const accountMatch = parseAccountMatch(accounts);
  const monthsNum = Math.min(Math.max(parseInt(months, 10) || 6, 1), 24);

  const since = new Date();
  since.setMonth(since.getMonth() - (monthsNum - 1));
  since.setDate(1);
  since.setHours(0, 0, 0, 0);

  const results = await Transaction.aggregate([
    { $match: { user: uid, date: { $gte: since }, ...accountMatch } },
    {
      $group: {
        _id: { year: { $year: "$date" }, month: { $month: "$date" }, type: "$type" },
        total: { $sum: "$amount" },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);

  const byMonth = new Map();
  for (const r of results) {
    const key = `${r._id.year}-${String(r._id.month).padStart(2, "0")}`;
    if (!byMonth.has(key)) byMonth.set(key, { month: key, income: 0, expense: 0 });
    byMonth.get(key)[r._id.type] = r.total;
  }

  return Array.from(byMonth.values());
}

export async function getSummary(req, res, next) {
  try {
    res.json(await getSummaryData(req.userId, req.query));
  } catch (err) {
    next(err);
  }
}

export async function getByCategory(req, res, next) {
  try {
    res.json(await getByCategoryData(req.userId, req.query));
  } catch (err) {
    next(err);
  }
}

export async function getByBank(req, res, next) {
  try {
    res.json(await getByBankData(req.userId, req.query));
  } catch (err) {
    next(err);
  }
}

export async function getTrend(req, res, next) {
  try {
    res.json(await getTrendData(req.userId, req.query.months, req.query.accounts));
  } catch (err) {
    next(err);
  }
}
