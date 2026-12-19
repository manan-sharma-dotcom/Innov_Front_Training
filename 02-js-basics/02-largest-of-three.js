const a = 24;
const b = 89;
const c = 53;

let largest;

if (a >= b && a >= c) {
  largest = a;
} else if (b >= a && b >= c) {
  largest = b;
} else {
  largest = c;
}

console.log(`${largest} is the largest number`);