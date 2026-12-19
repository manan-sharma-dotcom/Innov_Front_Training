const username = "manan_dev";
const password = "securePassword123";
const isAccountActive = true;

if (!username || !password) {
  console.log("Error: Username and password are required");
} else if (password.length < 8) {
  console.log("Error: Password must be at least 8 characters");
} else if (isAccountActive !== true) {
  console.log("Error: Account is suspended");
} else {
  console.log(`Login successful. Welcome back, ${username}!`);
}