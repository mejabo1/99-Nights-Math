import { Question, QuestionCategory } from '../types';

const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const VARIABLES = ['x', 'y', 'a', 'b', 'n', 'm', 'p', 'k'];

export const generateQuestion = (forcedCategory?: QuestionCategory): Question => {
  const categories = [
    QuestionCategory.SIMPLE_ADD,
    QuestionCategory.SIMPLE_SUB,
    QuestionCategory.WITH_CONSTANTS,
    QuestionCategory.TWO_VARS
  ];

  const category = forcedCategory || categories[Math.floor(Math.random() * categories.length)];
  const v = VARIABLES[Math.floor(Math.random() * VARIABLES.length)];

  switch (category) {
    case QuestionCategory.SIMPLE_ADD:
      return generateSimpleAdd(v);
    case QuestionCategory.SIMPLE_SUB:
      return generateSimpleSub(v);
    case QuestionCategory.WITH_CONSTANTS:
      return generateWithConstants(v);
    case QuestionCategory.TWO_VARS:
      return generateTwoVars(v);
    default:
      return generateSimpleAdd(v);
  }
};

// Type 1: Simple Addition (e.g., 3x + 4x)
const generateSimpleAdd = (v: string): Question => {
  const c1 = getRandomInt(2, 9);
  const c2 = getRandomInt(2, 9);
  const correct = c1 + c2;
  
  const text = `Simplify:\n${c1}${v} + ${c2}${v}`;
  
  const answers = [
    `${correct}${v}`,              // Correct
    `${correct}${v}^2`,            // Distractor: Added exponent
    `${correct}`,                  // Distractor: No variable
    `${c1}${c2}${v}`               // Distractor: Concatenation
  ].sort(() => 0.5 - Math.random());

  return {
    id: Math.random().toString(36).substr(2, 9),
    category: QuestionCategory.SIMPLE_ADD,
    text,
    answers,
    correctAnswerIndex: answers.indexOf(`${correct}${v}`),
  };
};

// Type 2: Simple Subtraction (e.g., 7y - 2y)
const generateSimpleSub = (v: string): Question => {
  const c1 = getRandomInt(5, 15);
  const c2 = getRandomInt(1, c1 - 1); // Ensure positive result for ease
  const correct = c1 - c2;
  
  const text = `Simplify:\n${c1}${v} - ${c2}${v}`;
  
  // If result is 1, usually written as just 'v', but for 6th grade '1v' might be clearer or 'v'. Let's use 'v' if 1.
  const correctStr = correct === 1 ? v : `${correct}${v}`;
  const wrong1 = correct === 1 ? `1` : `${correct}`;
  
  const answers = [
    correctStr,                    // Correct
    `${c1 + c2}${v}`,              // Distractor: Added instead of subtracted
    wrong1,                        // Distractor: Dropped variable
    `${correct}${v}^2`             // Distractor: Added exponent
  ].sort(() => 0.5 - Math.random());

  return {
    id: Math.random().toString(36).substr(2, 9),
    category: QuestionCategory.SIMPLE_SUB,
    text,
    answers,
    correctAnswerIndex: answers.indexOf(correctStr),
  };
};

// Type 3: Variable + Constants (e.g., 3x + 5 + 2x)
const generateWithConstants = (v: string): Question => {
  const c1 = getRandomInt(2, 6);
  const c2 = getRandomInt(2, 6);
  const k = getRandomInt(1, 10);
  
  // Format: c1*v + k + c2*v
  const text = `Simplify:\n${c1}${v} + ${k} + ${c2}${v}`;
  
  const sumC = c1 + c2;
  const correct = `${sumC}${v} + ${k}`;
  
  const answers = [
    correct,                       // Correct
    `${sumC + k}${v}`,             // Distractor: Combined unlike terms
    `${c1}${v} + ${c2 + k}`,       // Distractor: Added constant to wrong coeff
    `${sumC}${v} - ${k}`           // Distractor: Wrong sign
  ].sort(() => 0.5 - Math.random());

  return {
    id: Math.random().toString(36).substr(2, 9),
    category: QuestionCategory.WITH_CONSTANTS,
    text,
    answers,
    correctAnswerIndex: answers.indexOf(correct),
  };
};

// Type 4: Two Variables (e.g., 2a + 3b + 4a)
const generateTwoVars = (v1: string): Question => {
  // Get a second different variable
  let v2 = VARIABLES[Math.floor(Math.random() * VARIABLES.length)];
  while (v2 === v1) {
    v2 = VARIABLES[Math.floor(Math.random() * VARIABLES.length)];
  }

  const c1 = getRandomInt(2, 5);
  const c2 = getRandomInt(2, 5); // coeff for v2
  const c3 = getRandomInt(2, 5); // second coeff for v1
  
  // Format: c1*v1 + c2*v2 + c3*v1
  const text = `Simplify:\n${c1}${v1} + ${c2}${v2} + ${c3}${v1}`;
  
  const sumV1 = c1 + c3;
  const correct = `${sumV1}${v1} + ${c2}${v2}`;
  
  const answers = [
    correct,                       // Correct
    `${sumV1 + c2}${v1}${v2}`,     // Distractor: Combined all into one term
    `${c1}${v1} + ${c2 + c3}${v2}`,// Distractor: Added wrong terms
    `${sumV1}${v1} + ${c2}`        // Distractor: Dropped second variable
  ].sort(() => 0.5 - Math.random());

  return {
    id: Math.random().toString(36).substr(2, 9),
    category: QuestionCategory.TWO_VARS,
    text,
    answers,
    correctAnswerIndex: answers.indexOf(correct),
  };
};