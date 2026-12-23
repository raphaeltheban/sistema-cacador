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
    name = NAMES.get(i, p['name'].replace('Pulldown', 'Puxada')).strip()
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
