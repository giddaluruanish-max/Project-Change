// Starting plan and questions. Changing the plan in the app creates a new version; this file is only the first one.
// u: how a set is measured. w and r are the labels of its two numbers; opt means the first may be left empty.
const U = {
  kg: { n: 'Weight and reps', w: 'kg', r: 'reps' }, bw: { n: 'Bodyweight reps, weight optional', w: '+ kg', r: 'reps', opt: 1 }, assist: { n: 'Assistance, less is better', w: 'kg help', r: 'reps' }, drop: { n: 'Drop set', w: 'kg', r: 'reps' },
  sec: { n: 'Seconds held', r: 'seconds' }, secw: { n: 'Weight and seconds', w: 'kg', r: 'seconds' }, carry: { n: 'Weight and metres', w: 'kg', r: 'metres' }, min: { n: 'Minutes', r: 'minutes', cardio: 1 }, dist: { n: 'Kilometres and minutes', w: 'km', r: 'minutes', opt: 1, cardio: 1 }
};
const E = (id, n, s, lo, hi, r, u, m, c) => ({ id, n, s, lo, hi, r, u, m, c });
const PLAN = [
  { id: 'pull', n: 'Pull', wd: 1, ex: [
    E('pullup', 'Assisted pull-up', 3, 6, 8, 90, 'assist', ['lats', 'biceps', 'mid back'], 'Log the assistance: less is better.'),
    E('pulldown', 'Lat pulldown', 4, 8, 10, 120, 'kg', ['lats', 'biceps'], ''),
    E('row', 'Seated cable row', 3, 8, 12, 90, 'kg', ['mid back', 'lats', 'rear delts'], ''),
    E('hammer', 'Hammer curl', 3, 8, 12, 60, 'kg', ['biceps', 'forearms'], ''),
    E('preacher', 'Preacher curl', 3, 10, 12, 60, 'kg', ['biceps'], '')] },
  { id: 'push', n: 'Push', wd: 3, ex: [
    E('bench', 'Barbell bench press', 4, 5, 8, 120, 'kg', ['chest', 'front delts', 'triceps'], 'Total weight, bar included.'),
    E('inclinem', 'Incline dumbbell press', 3, 8, 10, 90, 'kg', ['chest', 'front delts', 'triceps'], 'Weight per hand.'),
    E('fly', 'Cable fly', 3, 12, 15, 60, 'kg', ['chest'], ''),
    E('vbar', 'Triceps pushdown', 3, 10, 12, 60, 'kg', ['triceps'], ''),
    E('latdrop', 'Lateral raise drop set', 3, 15, 15, 0, 'drop', ['side delts'], '')] },
  { id: 'core', n: 'Conditioning', wd: 4, ex: [
    E('cond', 'Intervals', 1, 20, 20, 0, 'min', ['engine'], ''),
    E('knee', 'Hanging knee raise', 3, 10, 12, 60, 'bw', ['abs'], ''),
    E('crunch', 'Cable crunch', 3, 10, 15, 60, 'kg', ['abs', 'obliques'], '')] },
  { id: 'upper', n: 'Upper', wd: 5, ex: [
    E('ohp', 'Overhead press', 4, 6, 10, 120, 'kg', ['front delts', 'side delts', 'triceps'], ''),
    E('shrug', 'Dumbbell shrug', 3, 10, 12, 60, 'kg', ['traps', 'forearms'], 'Weight per hand.'),
    E('facepull', 'Face pull', 3, 12, 15, 60, 'kg', ['rear delts', 'mid back', 'traps'], ''),
    E('lat', 'Lateral raise', 3, 12, 15, 45, 'kg', ['side delts'], '')] },
  { id: 'legs', n: 'Legs', wd: 6, ex: [
    E('squat', 'Back squat', 4, 5, 8, 150, 'kg', ['quads', 'glutes', 'adductors'], ''),
    E('rdl', 'Romanian deadlift', 3, 8, 10, 120, 'kg', ['hamstrings', 'glutes', 'lower back'], ''),
    E('press', 'Leg press', 3, 10, 12, 120, 'kg', ['quads', 'glutes'], ''),
    E('calf', 'Standing calf raise', 3, 10, 15, 60, 'kg', ['calves'], '')] }];
// The plan starts in the week of the first record: startPlan() in core.js sets this and each block's `from`, 13 weeks apart.
let PLAN_START;
const BLOCKS = [
  { n: 'Base', ch: {} },
  { n: 'Strength', ch: { pullup: { id: 'pullneg', n: 'Pull-up negative', s: 3, lo: 3, hi: 5, u: 'bw', c: 'Step to the top, lower slowly.' }, bench: { s: 5, lo: 4, hi: 6 }, squat: { s: 5, lo: 4, hi: 6 } } },
  { n: 'Volume', ch: { pullneg: { id: 'pull', n: 'Pull-up', s: 3, lo: 5, hi: 8, u: 'bw', c: '' }, bench: { s: 4, lo: 8, hi: 12 }, squat: { s: 4, lo: 8, hi: 12 } } },
  { n: 'Heavy', ch: { bench: { s: 4, lo: 3, hi: 5 }, squat: { s: 4, lo: 3, hi: 5 } } }];
const ENGINE = [['Bike', '30 sec hard, 90 sec easy', 10], ['Rower', '1 min hard, 1 min easy', 8], ['Hill sprints', '10 sec, 2 min rest', 8]];
const FINE = ['Calf stretch, 30 sec a side', 'Plank, 2 x 40 sec', 'Face pulls, 2 x 15'];
const MUSCLES = ['chest', 'front delts', 'side delts', 'rear delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lats', 'mid back', 'traps', 'lower back', 'neck', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves'];
const REGIONS = { 'Chest and shoulders': ['chest', 'front delts', 'side delts', 'rear delts'], Back: ['lats', 'mid back', 'traps', 'lower back', 'neck'], Arms: ['biceps', 'triceps', 'forearms'], Core: ['abs', 'obliques'], Legs: ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'] };
const WEEK_SETS = 8; // sets a week that count as covered, here and in the Workout score
const MORNING = ['Physical feeling', 'Mental clarity', 'Motivation', 'Calmness', 'Sleep quality', 'Confidence in follow-through'];
const NIGHT = ['Overall mood', 'Mental drain', 'Impulse handling', 'Presence', 'Did you do what mattered?', 'Satisfaction'];
// What 1 and 5 mean for each question.
const ENDS = { am: [['Poor', 'Strong'], ['Foggy', 'Clear'], ['None', 'High'], ['Restless', 'Calm'], ['Poor', 'Rested'], ['Doubtful', 'Certain']], pm: [['Low', 'Good'], ['Fresh', 'Drained'], ['Gave in', 'Held firm'], ['Elsewhere', 'Fully here'], ['No', 'Fully'], ['Unsatisfied', 'Satisfied']] };
