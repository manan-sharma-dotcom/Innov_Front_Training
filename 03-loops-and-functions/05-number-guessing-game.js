const secretNumber = 7;
const guesses = [3, 9, 5, 7, 10];
let index = 0;
let found = false;

while (index < guesses.length && !found) {
  const currentGuess = guesses[index];
  if (currentGuess === secretNumber) {
    console.log(`Attempt ${index + 1}: Guessed ${currentGuess} - Correct!`);
    found = true;
  } else if (currentGuess < secretNumber) {
    console.log(`Attempt ${index + 1}: Guessed ${currentGuess} - Too low`);
  } else {
    console.log(`Attempt ${index + 1}: Guessed ${currentGuess} - Too high`);
  }
  index++;
}