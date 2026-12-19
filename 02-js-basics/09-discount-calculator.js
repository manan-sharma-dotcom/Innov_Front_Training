const orderAmount = 1200;
const isPremiumMember = true;

let discountPercent = 0;

if (orderAmount >= 1000 && isPremiumMember) {
  discountPercent = 20;
} else if (orderAmount >= 1000 || isPremiumMember) {
  discountPercent = 10;
} else if (orderAmount >= 500) {
  discountPercent = 5;
}

const discountAmount = (orderAmount * discountPercent) / 100;
const finalTotal = orderAmount - discountAmount;

console.log(`Discount: ${discountPercent}% | Final Total: ${finalTotal}`);