let expenses = [
  { id: 1, title: "Groceries", amount: 1200, category: "Food" },
  { id: 2, title: "Metro Pass", amount: 600, category: "Transport" },
  { id: 3, title: "Dinner", amount: 850, category: "Food" },
];

const addExpense = (list, newExpense) => {
  const nextId = list.length > 0 ? list[list.length - 1].id + 1 : 1;
  return [...list, { id: nextId, ...newExpense }];
};

const filterByCategory = (list, category) =>
  list.filter((item) => item.category === category);

const getTotalsByCategory = (list) =>
  list.reduce((acc, { category, amount }) => {
    acc[category] = (acc[category] || 0) + amount;
    return acc;
  }, {});

expenses = addExpense(expenses, {
  title: "Electricity Bill",
  amount: 1500,
  category: "Utilities",
});

console.log("All Expenses:", expenses);
console.log("Food Only:", filterByCategory(expenses, "Food"));
console.log("Totals by Category:", getTotalsByCategory(expenses));