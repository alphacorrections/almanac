// The question on each journal page. It changes every day, and it's the same for everyone on the same day,
// so two people keeping their own journals can talk about it if they want to.
import { daysBetween } from "./dates.js";

export const ASK = [
  // small and close
  "What did today smell, taste or sound like?", "What’s the best thing you ate today?", "What made you laugh, even a little?", "What’s in your pockets or bag right now, and why?", "What did you notice on your way somewhere?",
  "What was the light like today?", "Which five minutes of today would you keep?", "What did you touch today that felt nice?", "What’s one thing you saw that nobody else noticed?", "What did your morning feel like, in three words?",
  "What’s on your nightstand, and what does it say about this week?", "What did you wear, and how did it feel?", "What was the quietest part of today?", "What did you almost forget to enjoy?", "If today had a color, which one, and why?",
  "What song fits today?", "What did the sky do today?", "What’s something small that worked just the way it should?", "What did you do slowly today?", "What’s the coziest thing within reach?",
  // people
  "Who made today better, and do they know?", "What’s something kind you overheard or saw?", "Who would you like to call, and what would you say first?", "What did someone teach you lately?", "What’s a compliment you still think about?",
  "Who do you feel most like yourself around?", "What’s something you admire in a friend?", "What would you thank someone for, if it weren’t awkward?", "What’s a story your family always tells?", "Who did you help today, even a little?",
  "What do you wish more people asked you?", "What’s something you and someone you love both find funny?", "What did you say today that you’re glad you said?", "Who from the past would enjoy hearing about your life now?", "What’s a tradition you’d like to start?",
  "How do people know when you care about them?", "What’s the last thing someone did that surprised you in a good way?", "What do you like about how you were with someone today?", "Who taught you how to rest?", "What’s a conversation you’d like to have again?",
  // doing and trying
  "What did you finish that you’d been putting off?", "What was harder than it looked, and you did it anyway?", "What did you get a tiny bit better at?", "What would you do again exactly the same way?", "What did you decide not to do, and how did that feel?",
  "What took less time than you expected?", "What are you in the middle of that you’re enjoying?", "What’s a problem you solved without anyone noticing?", "What did you do today that past you would be impressed by?", "What’s one thing you made, fixed or tidied?",
  "What helped you get started today?", "What’s something you learned by getting it wrong?", "What did you do just because you wanted to?", "What would make tomorrow ten percent easier?", "Which habit is starting to feel like yours?",
  "What are you glad you said no to?", "What did you stick with when you could have stopped?", "What’s a skill you use every day without thinking about it?", "What did you start this week that you want to keep?", "What’s the next small step on something that matters to you?",
  // looking inward
  "What’s taking up the most room in your head? Put it down here.", "What do you need more of this week?", "What do you need less of this week?", "What did your body ask for today?", "What gave you energy, and what took it?",
  "What are you proud of that you haven’t told anyone?", "What’s something you’ve forgiven yourself for?", "What are you looking forward to, big or small?", "When did you feel most like you today?", "What’s a worry you can leave on this page tonight?",
  "What’s true today that wasn’t true a year ago?", "What do you believe now that you didn’t used to?", "What’s something you’re allowed to change your mind about?", "What does a good day look like for you, honestly?", "What would you tell a friend who had the day you had?",
  "What are you curious about lately?", "What feeling visited today, and what did it want?", "What’s something you’re quietly good at?", "What would you do with a free afternoon and no guilt?", "What’s one thing you want to remember about being this age?",
  "What’s been on your mind that turned out fine?", "What do you do that makes you feel at home?", "What’s a rule you made up for yourself that you could drop?", "What does rest look like for you right now?", "What’s something you’re ready to be done with?",
  // memory
  "What’s a smell that takes you straight back somewhere?", "Describe a room you used to know by heart.", "What did you love doing when you were nine?", "What’s the best gift you ever gave?", "What’s a trip you’d take again tomorrow?",
  "What’s a meal you’ll never forget, and who was there?", "What did you used to be afraid of?", "What’s a photo you’re glad exists?", "What’s the best advice you ignored?", "What’s a place that feels like a deep breath?",
  "What’s something you used to have that you still miss?", "What’s your favorite thing about where you grew up?", "What’s the first song you knew all the words to?", "What’s a day you’d live twice?", "What’s something you’ve kept for years, and why?",
  // playful and imagining
  "Give today a title, like an episode of a show.", "If today were a weather report, what would it say?", "What would your pet, or a pet you wish you had, say about your day?", "Write the first line of a story that starts tonight.", "What superpower would have helped today?",
  "Plan a perfect Sunday, hour by hour.", "If you opened a tiny shop, what would it sell?", "What would you put in a time capsule from this month?", "Write today’s review, with a star rating.", "What would the menu be if you had friends over tomorrow?",
  "Describe today to someone who has never been to Earth.", "What’s a word you love the sound of?", "What would you name this month?", "If your home could talk, what would it thank you for?", "What’s a harmless secret about you?",
  "What would you paint on a big blank wall?", "Invent a holiday. How do people celebrate it?", "What would you like to be asked in an interview?", "What’s a tiny luxury you’d keep forever?", "Which character would you invite to dinner?",
  // ahead
  "What do you want next month to feel like?", "Write one line to yourself a year from now.", "What’s something you’d like to learn this year?", "Where would you like to wake up one day?", "What’s one thing you’d like to do more on purpose?",
  "What’s a small promise you can keep tomorrow?", "What are you slowly building?", "What would you try if nobody were watching?", "What’s a door you’re glad you walked through?", "What do you hope someone says about you?",
];
/** For a day they've marked as a rough one. Nothing here asks for a bright side. */
export const GENTLE = [
  "What was the hardest part? You don’t have to fix it here.", "What got you through today?", "What do you need tonight?", "What can wait until tomorrow?", "What would help, even a little?",
  "What would you say to a friend who felt like this?", "What’s one thing that didn’t ask anything of you today?", "Who could you lean on, and what would you ask for?", "Where do you feel it in your body?", "What are you carrying that isn’t yours?",
  "What’s one true thing, with no spin on it?",
];
/** What the three lines at the top ask for. */
export const TOPS = ["Three good things", "Three small wins", "Three things that made you smile", "Three things you’re thankful for", "Three things you noticed", "Three moments worth keeping", "Three things that went right", "Three things you did for yourself", "Three nice sounds, sights or tastes", "Three people who crossed your mind", "Three things you’d do again", "Three things that made today easier", "Three things you’re glad you own", "Three things to tell someone about"];

const day0 = "2026-01-01", mod = (a, n) => ((a % n) + n) % n, gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** Walks through a whole list before any repeat, in an order that doesn't look like one. */
function walk(list, day, step, skip = 0) { let s = step; while (gcd(s, list.length) !== 1) s++; return list[mod((daysBetween(day0, day) + skip * 17) * s, list.length)]; }
export const askFor = (day, rough = false, skip = 0) => (rough ? walk(GENTLE, day, 3, skip) : walk(ASK, day, 53, skip));
export const topFor = (day, rough = false) => (rough ? "Three things that helped, even a little" : walk(TOPS, day, 5));
