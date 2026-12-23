// Planos prontos. Dias: 0 é domingo. Cada item: [exercício, séries, repetições].
const w = (title, days, ...items) => ({ title, days, items });

export const PLANS = [
  { id: 'iniciante', title: 'Primeiros passos na academia', where: 'Academia', level: 'Iniciante', days: 3,
    about: 'Corpo inteiro. Alterne A e B em 3 dias da semana, com um dia de descanso entre eles.',
    workouts: [
      w('Corpo inteiro A', [1, 5], ['Leg_Press', 3, '10-12'], ['Leverage_Chest_Press', 3, '10-12'], ['Seated_Cable_Rows', 3, '10-12'],
        ['Seated_Leg_Curl', 3, '12'], ['Side_Lateral_Raise', 2, '12'], ['Plank', 3, '30 s']),
      w('Corpo inteiro B', [3], ['Goblet_Squat', 3, '10-12'], ['Wide-Grip_Lat_Pulldown', 3, '10-12'], ['Dumbbell_Shoulder_Press', 3, '10-12'],
        ['Leg_Extensions', 3, '12'], ['Triceps_Pushdown', 2, '12'], ['Dumbbell_Bicep_Curl', 2, '12'], ['Crunches', 3, '15']),
    ] },
  { id: 'abc', title: 'ABC clássico', where: 'Academia', level: 'Intermediário', days: 3,
    about: 'Um grupo por dia. Faça A, B e C em 3 dias da semana.',
    workouts: [
      w('A: peito, ombros e tríceps', [1], ['Barbell_Bench_Press_-_Medium_Grip', 4, '8-10'], ['Incline_Dumbbell_Press', 3, '10'],
        ['Butterfly', 3, '12'], ['Dumbbell_Shoulder_Press', 3, '10'], ['Side_Lateral_Raise', 3, '12-15'], ['Triceps_Pushdown_-_Rope_Attachment', 3, '12']),
      w('B: costas e bíceps', [3], ['Wide-Grip_Lat_Pulldown', 4, '8-10'], ['Bent_Over_Barbell_Row', 3, '10'], ['Seated_Cable_Rows', 3, '10-12'],
        ['Face_Pull', 3, '15'], ['Barbell_Curl', 3, '10'], ['Hammer_Curls', 3, '12']),
      w('C: pernas e abdômen', [5], ['Barbell_Squat', 4, '8-10'], ['Leg_Press', 3, '12'], ['Leg_Extensions', 3, '12'],
        ['Lying_Leg_Curls', 3, '12'], ['Standing_Calf_Raises', 4, '15'], ['Hanging_Leg_Raise', 3, '10-12']),
    ] },
  { id: 'supinf', title: 'Superior e inferior', where: 'Academia', level: 'Intermediário', days: 4,
    about: 'Cada treino duas vezes por semana, por exemplo segunda, terça, quinta e sexta.',
    workouts: [
      w('Superior', [1, 4], ['Dumbbell_Bench_Press', 4, '8-10'], ['One-Arm_Dumbbell_Row', 4, '10'], ['Standing_Military_Press', 3, '8-10'],
        ['Wide-Grip_Lat_Pulldown', 3, '10-12'], ['Lying_Triceps_Press', 3, '10-12'], ['Preacher_Curl', 3, '10-12']),
      w('Inferior', [2, 5], ['Barbell_Squat', 4, '6-8'], ['Romanian_Deadlift', 3, '8-10'], ['Dumbbell_Lunges', 3, '10 por perna'],
        ['Barbell_Hip_Thrust', 3, '10'], ['Seated_Calf_Raise', 4, '15'], ['Plank', 3, '45 s']),
    ] },
  { id: 'abcde', title: 'ABCDE', where: 'Academia', level: 'Avançado', days: 5,
    about: 'Um grupo principal por dia, cinco dias por semana.',
    workouts: [
      w('A: peito', [1], ['Barbell_Bench_Press_-_Medium_Grip', 4, '6-8'], ['Incline_Dumbbell_Press', 4, '8-10'], ['Incline_Dumbbell_Flyes', 3, '12'], ['Cable_Crossover', 3, '12-15']),
      w('B: costas', [2], ['Barbell_Deadlift', 4, '5'], ['Pullups', 4, '6-10'], ['Bent_Over_Barbell_Row', 4, '8-10'], ['Seated_Cable_Rows', 3, '12']),
      w('C: pernas', [3], ['Barbell_Squat', 5, '5-8'], ['Leg_Press', 4, '10-12'], ['Romanian_Deadlift', 3, '10'], ['Leg_Extensions', 3, '12-15'], ['Standing_Calf_Raises', 5, '12-15']),
      w('D: ombros e abdômen', [4], ['Standing_Military_Press', 4, '6-8'], ['Side_Lateral_Raise', 4, '12-15'], ['Reverse_Flyes', 3, '15'], ['Hanging_Leg_Raise', 4, '12'], ['Russian_Twist', 3, '20']),
      w('E: braços', [5], ['Barbell_Curl', 4, '8-10'], ['Lying_Triceps_Press', 4, '8-10'], ['Hammer_Curls', 3, '12'], ['Triceps_Pushdown', 3, '12'], ['Preacher_Curl', 3, '12']),
    ] },
  { id: 'casa', title: 'Em casa, sem equipamento', where: 'Casa', level: 'Iniciante', days: 3,
    about: 'Só o peso do corpo. Se a flexão estiver difícil, apoie os joelhos no chão.',
    workouts: [
      w('Casa: superior e abdômen', [1], ['Pushups', 3, '8-12'], ['Push-Up_Wide', 3, '8-10'], ['Superman', 3, '12'], ['Plank', 3, '30 s'], ['Air_Bike', 3, '20']),
      w('Casa: pernas e glúteos', [3], ['Bodyweight_Squat', 4, '15'], ['Bodyweight_Walking_Lunge', 3, '10 por perna'], ['Butt_Lift_Bridge', 3, '15'], ['Single_Leg_Glute_Bridge', 3, '10 por perna'], ['Side_Bridge', 3, '20 s por lado']),
      w('Casa: cardio', [5], ['Star_Jump', 4, '12'], ['Mountain_Climbers', 4, '30 s'], ['Lateral_Bound', 3, '8 por lado'], ['Fast_Skipping', 4, '30 s'], ['Reverse_Crunch', 3, '15']),
    ] },
  { id: 'halteres', title: 'Só com halteres', where: 'Casa ou academia', level: 'Iniciante', days: 3,
    about: 'Alterne os dois treinos. O supino pede um banco.',
    workouts: [
      w('Halteres A', [1, 5], ['Goblet_Squat', 4, '10-12'], ['Dumbbell_Bench_Press', 3, '10-12'], ['One-Arm_Dumbbell_Row', 3, '10 por lado'], ['Side_Lateral_Raise', 3, '12'], ['Hammer_Curls', 3, '12']),
      w('Halteres B', [3], ['Dumbbell_Lunges', 3, '10 por perna'], ['Dumbbell_Shoulder_Press', 3, '10'], ['Reverse_Flyes', 3, '12'], ['Dumbbell_Bicep_Curl', 3, '12'], ['Russian_Twist', 3, '20']),
    ] },
  { id: 'mobilidade', title: 'Alongamento e mobilidade', where: 'Qualquer lugar', level: 'Iniciante', days: 2,
    about: 'Leve, para dias de descanso. Segure cada posição sem dor.',
    workouts: [
      w('Alongar o corpo todo', [3, 6], ['Cat_Stretch', 2, '30 s'], ['Childs_Pose', 2, '30 s'], ['Kneeling_Hip_Flexor', 2, '30 s por lado'], ['Hamstring_Stretch', 2, '30 s por lado'], ['Shoulder_Stretch', 2, '30 s por lado'], ['Worlds_Greatest_Stretch', 2, '5 por lado']),
    ] },
];
