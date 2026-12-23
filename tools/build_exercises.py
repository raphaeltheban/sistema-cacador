"""Gera data/exercises.json e media/*.webp.

Uso: python3 tools/build_exercises.py <pasta do free-exercise-db> <exercises-ptbr-full-translation.json>
Fontes: github.com/yuhonas/free-exercise-db (Unlicense), github.com/joao-gugel/exercicios-bd-ptbr (CC0)
"""
import json, re, sys
from pathlib import Path
from PIL import Image, ImageOps

src, pt_file = Path(sys.argv[1]), Path(sys.argv[2])
root = Path(__file__).resolve().parent.parent
en = json.loads((src / 'dist/exercises.json').read_text())
pt = {p['id']: p for p in json.loads(pt_file.read_text())}

EQUIP = {'body only': 'corpo', 'barbell': 'barra', 'other': 'outros', 'dumbbell': 'halteres', 'cable': 'polia',
         'machine': 'maquina', 'kettlebells': 'kettlebell', 'bands': 'elastico', 'medicine ball': 'medicinal',
         'exercise ball': 'bola', 'foam roll': 'rolo', 'e-z curl bar': 'barraw'}
# A base original esconde alguns aparelhos em "body only", "machine" e "other".
DETAIL = [(r'Smith', 'smith'), (r'Treadmill|Bicycling|Elliptical|Stairmaster|Rowing_Stationary|Recumbent_Bike|Step_Mill', 'cardio'),
          (r'Pull-?[Uu]p|Chin-?[Uu]p|Muscle_Up|Hanging_(Leg|Pike)|Knee_Raise_On_Parallel|Parallel_Bar|Dips_-_|Kipping|Rocky_Pull|Gorilla', 'fixa'),
          (r'Rope_Jumping|Battling_Ropes|Rope_Climb', 'corda')]
MUSCLE = {'quadriceps': 'Quadríceps', 'shoulders': 'Ombros', 'abdominals': 'Abdômen', 'chest': 'Peito',
          'hamstrings': 'Posterior de coxa', 'triceps': 'Tríceps', 'biceps': 'Bíceps', 'lats': 'Costas (dorsais)',
          'middle back': 'Costas (meio)', 'calves': 'Panturrilhas', 'lower back': 'Lombar', 'forearms': 'Antebraços',
          'glutes': 'Glúteos', 'traps': 'Trapézio', 'adductors': 'Adutores', 'neck': 'Pescoço', 'abductors': 'Abdutores'}
TYPE = {'strength': 'forca', 'stretching': 'alongamento', 'plyometrics': 'saltos', 'powerlifting': 'forca',
        'cardio': 'cardio', 'olympic weightlifting': 'olimpico', 'strongman': 'forca'}
# Nomes usados nas academias daqui, onde a tradução ficou literal demais.
NAMES = {'Fast_Skipping': 'Skipping Rápido (Joelhos Altos)', 'Side_Bridge': 'Prancha Lateral', 'Butt_Lift_Bridge': 'Elevação de Quadril no Chão', 'Mountain_Climbers': 'Escalador (Mountain Climber)',
         'Chin-Up': 'Barra Fixa Supinada', 'Butterfly': 'Voador (Peck Deck)', 'Leg_Extensions': 'Cadeira Extensora',
         'Lying_Leg_Curls': 'Mesa Flexora', 'Seated_Leg_Curl': 'Cadeira Flexora', 'Thigh_Abductor': 'Cadeira Abdutora',
         'Thigh_Adductor': 'Cadeira Adutora', 'Split_Squat_with_Dumbbells': 'Agachamento Búlgaro com Halteres',
         'Jogging_Treadmill': 'Trote na Esteira', 'Wide-Grip_Lat_Pulldown': 'Puxada Frontal com Pegada Aberta',
         'Bodyweight_Squat': 'Agachamento Livre sem Peso', 'Bodyweight_Walking_Lunge': 'Avanço Caminhando sem Peso',
         'Air_Bike': 'Abdominal Bicicleta', 'Leverage_Chest_Press': 'Supino na Máquina', 'Seated_Cable_Rows': 'Remada Baixa na Polia',
         'Pushups': 'Flexão de Braços', 'Seated_Calf_Raise': 'Panturrilha Sentado', 'Standing_Calf_Raises': 'Panturrilha em Pé',
         'Cable_Crossover': 'Crossover na Polia', 'Bicycling_Stationary': 'Bicicleta Ergométrica',
         'Cat_Stretch': 'Alongamento do Gato', 'Triceps_Pushdown': 'Tríceps na Polia',
         'Triceps_Pushdown_-_Rope_Attachment': 'Tríceps na Polia com Corda'}
NAMES |= {
    'Around_The_Worlds': 'Volta ao Mundo com Halteres',
    'Power_Clean': 'Metida ao Peito (Power Clean)',
    'Snatch_from_Blocks': 'Arranco a Partir de Blocos',
    'Hang_Clean': 'Metida ao Peito Suspensa (Hang Clean)',
    'Hang_Snatch': 'Arranco Suspenso (Hang Snatch)',
    'Bent_Press': 'Desenvolvimento Inclinado com Kettlebell (Bent Press)',
    'Clean': 'Metida ao Peito (Clean)',
    'Clean_from_Blocks': 'Metida ao Peito a Partir de Blocos',
    'Double_Kettlebell_Alternating_Hang_Clean': 'Metida ao Peito Alternada com Dois Kettlebells',
    'One-Arm_Kettlebell_Clean_and_Jerk': 'Arremesso Unilateral com Kettlebell',
    'Two-Arm_Kettlebell_Clean': 'Metida ao Peito com Dois Kettlebells',
    'Open_Palm_Kettlebell_Clean': 'Metida ao Peito com Kettlebell e Palma Aberta',
    'Bottoms-Up_Clean_From_The_Hang_Position': 'Metida ao Peito com Kettlebell Invertido',
    'Clean_and_Jerk': 'Arremesso (Clean and Jerk)',
    'Clean_and_Press': 'Metida ao Peito com Desenvolvimento',
    'Kettlebell_Dead_Clean': 'Metida ao Peito com Kettlebell a Partir do Chão',
    'Kettlebell_Hang_Clean': 'Metida ao Peito Suspensa com Kettlebell',
    'One-Arm_Kettlebell_Clean': 'Metida ao Peito Unilateral com Kettlebell',
    'One-Arm_Open_Palm_Kettlebell_Clean': 'Metida ao Peito Unilateral com Palma Aberta',
    'Cuban_Press': 'Desenvolvimento Cubano',
    'Lower_Back_Curl': 'Extensão Lombar no Chão',
    'Snatch_Deadlift': 'Levantamento Terra com Pegada de Arranco',
    'Kneeling_Arm_Drill': 'Movimento de Braços Ajoelhado',
    'Single-Cone_Sprint_Drill': 'Corrida ao Redor de um Cone',
    'Clean_Shrug': 'Encolhimento com Pegada de Metida ao Peito',
    'Face_Pull': 'Puxada para o Rosto (Face Pull)',
    'Handstand_Push-Ups': 'Flexão em Parada de Mãos',
    'Glute_Ham_Raise': 'Elevação de Posterior e Glúteo (Glute-Ham)',
    'JM_Press': 'Supino JM',
    'Clean_Deadlift': 'Levantamento Terra com Pegada de Metida ao Peito',
    'Pallof_Press': 'Pallof na Polia (Antirrotação)',
    'Pallof_Press_With_Rotation': 'Pallof na Polia com Rotação',
    'Smith_Machine_Hang_Power_Clean': 'Metida ao Peito no Smith',
    'Kettlebell_Seesaw_Press': 'Desenvolvimento Alternado com Kettlebells',
    'See-Saw_Press_Alternating_Side_Press': 'Desenvolvimento Alternado em Gangorra',
    'Anti-Gravity_Press': 'Desenvolvimento Deitado de Bruços',
    'Arnold_Dumbbell_Press': 'Desenvolvimento Arnold com Halteres',
    'Kettlebell_Arnold_Press': 'Desenvolvimento Arnold com Kettlebell',
    'Standing_Bradford_Press': 'Desenvolvimento Bradford em Pé',
    'Bradford_Rocky_Presses': 'Desenvolvimento Bradford (Rocky)',
    'Pin_Presses': 'Supino com Pinos',
    'Shoulder_Press_-_With_Bands': 'Desenvolvimento de Ombros com Elástico',
    'Calf_Press': 'Panturrilha na Máquina',
    'Calf_Press_On_The_Leg_Press_Machine': 'Panturrilha no Leg Press',
    'Standing_Cable_Chest_Press': 'Supino em Pé na Polia',
    'Svend_Press': 'Compressão de Peito com Anilhas (Svend)',
    'Cable_Chest_Press': 'Supino na Polia',
    'Incline_Cable_Chest_Press': 'Supino Inclinado na Polia',
    'Neck_Press': 'Supino em Direção ao Pescoço',
    'Kettlebell_Seated_Press': 'Desenvolvimento Sentado com Kettlebell',
    'Tate_Press': 'Tríceps Tate com Halteres',
    'Pull_Through': 'Extensão de Quadril na Polia (Pull Through)',
    'Push_Press': 'Desenvolvimento com Impulso (Push Press)',
    'Push_Press_-_Behind_the_Neck': 'Desenvolvimento com Impulso Atrás da Nuca',
    'Double_Kettlebell_Push_Press': 'Desenvolvimento com Impulso e Dois Kettlebells',
    'Clean_Pull': 'Puxada de Metida ao Peito',
    'Snatch_Balance': 'Equilíbrio de Arranco',
    'Heaving_Snatch_Balance': 'Equilíbrio de Arranco com Impulso',
    'Double_Kettlebell_Snatch': 'Arranco com Dois Kettlebells',
    'Step_Mill': 'Escada Rolante (Step Mill)',
    'Barbell_Step_Ups': 'Subida no Banco com Barra',
    'Dumbbell_Step_Ups': 'Subida no Banco com Halteres',
    'Step-up_with_Knee_Raise': 'Subida no Banco com Elevação de Joelho',
    'Smith_Machine_Stiff-Legged_Deadlift': 'Stiff no Smith',
    'Chain_Press': 'Supino com Correntes na Polia',
    'Body_Tricep_Press': 'Tríceps com o Peso do Corpo',
    'Snatch': 'Arranco (Snatch)',
}
# A base não traz instruções para estes.
STEPS = {
    'Side_Jackknife': ['Deite-se de lado, com uma perna sobre a outra e a mão de cima atrás da cabeça.', 'Eleve a perna de cima e aproxime o cotovelo do quadril.', 'Desça devagar e repita. Depois troque de lado.'],
    'One-Arm_Kettlebell_Swings': ['Com os pés afastados, segure o kettlebell com uma mão entre as pernas.', 'Leve o quadril para trás, com as costas retas.', 'Estenda o quadril com força, levando o kettlebell até a altura do peito.', 'Deixe-o voltar entre as pernas e repita. Depois troque de braço.'],
    'Iron_Cross': ['Em pé, segure os halteres à frente das coxas, com os joelhos levemente flexionados.', 'Abra os braços até a altura dos ombros.', 'Volte devagar à posição inicial.'],
    'Side_Bridge': ['Deite-se de lado, apoiado no antebraço, com o cotovelo abaixo do ombro.', 'Eleve o quadril até alinhar o corpo da cabeça aos pés.', 'Mantenha a posição, respirando normalmente. Depois troque de lado.'],
    'Push_Press': ['Em pé, apoie a barra na frente dos ombros.', 'Flexione um pouco os joelhos, mantendo o tronco reto.', 'Estenda as pernas com força e empurre a barra acima da cabeça.', 'Desça a barra até os ombros com controle.'],
}
# Comuns, mas sem foto na base.
EXTRA = [
    ('Burpees', 'Burpee', 'corpo', ['Quadríceps', 'Peito'], 'cardio', ['Agache e apoie as mãos no chão.', 'Leve os pés para trás até a posição de flexão.', 'Volte os pés para perto das mãos e salte com os braços para cima.']),
    ('Jumping_Jacks', 'Polichinelo', 'corpo', ['Panturrilhas', 'Ombros'], 'cardio', ['Fique em pé com os pés juntos.', 'Salte abrindo as pernas e erguendo os braços.', 'Salte de volta à posição inicial.']),
    ('High_Knees', 'Corrida Parada com Joelhos Altos', 'corpo', ['Quadríceps'], 'cardio', ['Corra no lugar, elevando os joelhos até a altura do quadril.']),
    ('Running_Outdoor', 'Corrida ao Ar Livre', 'corpo', ['Quadríceps', 'Panturrilhas'], 'cardio', ['Corra em um ritmo que você consiga manter.']),
    ('Walking_Outdoor', 'Caminhada ao Ar Livre', 'corpo', ['Quadríceps', 'Panturrilhas'], 'cardio', ['Caminhe com postura ereta e passo firme.']),
    ('Swimming_Freestyle', 'Natação (Crawl)', 'outros', ['Costas (dorsais)', 'Ombros'], 'cardio', ['Nade alternando os braços e batendo as pernas, respirando pela lateral.']),
    ('Shadow_Boxing', 'Boxe Sombra', 'corpo', ['Ombros'], 'cardio', ['Em guarda, solte golpes no ar movendo os pés sem parar.']),
]

out, seen = [], set()
for e in en:
    if not e['images']:
        continue
    i, p = e['id'], pt[e['id']]
    equip = EQUIP[e['equipment']]
    if equip in ('corpo', 'outros', 'maquina', 'barra'):
        equip = next((v for pat, v in DETAIL if re.search(pat, i)), equip)
    name = NAMES.get(i, p['name'].replace('Pulldown', 'Puxada').replace('Smith Machine', 'Smith')).strip()
    if name.lower() in seen:
        name = f"{name} ({e['name']})"
    seen.add(name.lower())
    out.append({'id': i, 'name': name, 'en': e['name'], 'equip': equip, 'type': TYPE[e['category']],
                'muscles': [MUSCLE[m] for m in e['primaryMuscles']], 'also': [MUSCLE[m] for m in e['secondaryMuscles']],
                'steps': p['instructions'] or STEPS[i], 'media': True})
    target = root / 'media' / f'{i}.webp'
    if not target.exists():
        sheet = Image.new('RGB', (960, 320), '#0a1430')
        for n in (0, 1):
            with Image.open(src / 'exercises' / i / f'{n}.jpg') as im:
                sheet.paste(ImageOps.pad(im.convert('RGB'), (480, 320), color='#0a1430'), (480 * n, 0))
        sheet.save(target, quality=62, method=5)
for i, name, equip, muscles, kind, steps in EXTRA:
    out.append({'id': i, 'name': name, 'en': i.replace('_', ' '), 'equip': equip, 'type': kind,
                'muscles': muscles, 'also': [], 'steps': steps, 'media': False})
out.sort(key=lambda x: x['name'].lower())
(root / 'data/exercises.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out), 'exercícios')
