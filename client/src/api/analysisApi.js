import axiosClient from "./axiosClient";

// `accounts` is an optional array of account ids. Empty/omitted = all
// accounts (the server skips the filter), so existing callers keep working.
function withAccounts(params, accounts) {
  return accounts && accounts.length > 0 ? { ...params, accounts: accounts.join(",") } : params;
}

export function fetchSummary(range = {}, accounts = []) {
  return axiosClient.get("/analysis/summary", { params: withAccounts(range, accounts) }).then((res) => res.data);
}

export function fetchByCategory(range = {}, accounts = []) {
  return axiosClient.get("/analysis/by-category", { params: withAccounts(range, accounts) }).then((res) => res.data);
}

export function fetchByBank(range = {}, accounts = []) {
  return axiosClient.get("/analysis/by-bank", { params: withAccounts(range, accounts) }).then((res) => res.data);
}

export function fetchTrend(months = 6, accounts = []) {
  return axiosClient.get("/analysis/trend", { params: withAccounts({ months }, accounts) }).then((res) => res.data);
}
