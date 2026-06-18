// ----- ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ -----
let userData = {
  age: null,
  gender: null,
  selfRating: null,
  candidates: [],
  candidateIndex: 0
};
let allCandidates = null;

// ----- ЗАГРУЗКА МАНИФЕСТА С ДИАГНОСТИКОЙ -----
async function loadManifest() {
  try {
    const res = await fetch('photos/manifest.json');
    if (!res.ok) {
      alert(`❌ Не удалось загрузить manifest.json (статус ${res.status}). Проверьте путь и наличие файла.`);
      console.error(`Ошибка загрузки: статус ${res.status}`);
      return false;
    }
    const text = await res.text();
    try {
      allCandidates = JSON.parse(text);
      console.log('✅ Манифест загружен:', allCandidates);
      return true;
    } catch (e) {
      alert(`❌ Ошибка в JSON: ${e.message}. Проверьте синтаксис manifest.json.`);
      console.error('Ошибка парсинга JSON:', e);
      return false;
    }
  } catch (e) {
    alert(`❌ Ошибка сети: ${e.message}. Возможно, вы открываете файл локально (file://). Используйте сервер (Live Server).`);
    console.error('Fetch error:', e);
    return false;
  }
}

// ----- ПОДБОР КАНДИДАТОВ -----
function selectCandidates(userAge, gender) {
  const targetGender = gender === 'male' ? 'women' : 'men';
  const pool = allCandidates[targetGender];
  if (!pool || pool.length === 0) {
    alert(`Нет кандидатов для пола "${targetGender}". Добавьте фото в папку ${targetGender} и обновите manifest.json.`);
    return [];
  }

  // Сортируем по близости возраста
  const sorted = pool.map(c => ({ ...c, diff: Math.abs(c.age - userAge) }))
                     .sort((a, b) => a.diff - b.diff);

  const selected = sorted.slice(0, 5);
  // Перемешиваем
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }
  return selected.map(c => ({
    name: c.name,
    age: c.age,
    file: c.file,
    rating: null
  }));
}

// ----- ОТРИСОВКА КНОПОК ОЦЕНКИ -----
function renderRatingButtons(containerId) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement('button');
    btn.textContent = i;
    btn.dataset.value = i;
    btn.addEventListener('click', function () {
      container.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
      this.classList.add('selected');
      container.dataset.selected = i;
    });
    container.appendChild(btn);
  }
}

// ----- ПОКАЗАТЬ ШАГ -----
function showStep(id) {
  document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ----- ПОКАЗАТЬ ТЕКУЩЕГО КАНДИДАТА -----
function showCandidate() {
  const idx = userData.candidateIndex;
  const candidates = userData.candidates;
  if (idx >= candidates.length) return;

  const c = candidates[idx];
  const container = document.getElementById('candidate-container');
  container.innerHTML = '';

  const block = document.createElement('div');
  block.className = 'candidate-block';
  const imgPath = `photos/${c.file}`;
  block.innerHTML = `
    <img src="${imgPath}" alt="фото" onerror="this.src='https://via.placeholder.com/200?text=No+img'" />
    <div class="info">
      <div class="name">${c.name}</div>
      <div class="age">${c.age} лет</div>
    </div>
  `;
  container.appendChild(block);

  const ratingContainer = document.createElement('div');
  ratingContainer.className = 'rating-buttons';
  ratingContainer.id = 'candidate-rating-buttons';
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement('button');
    btn.textContent = i;
    btn.dataset.value = i;
    btn.addEventListener('click', function () {
      ratingContainer.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
      this.classList.add('selected');
      ratingContainer.dataset.selected = i;
      document.getElementById('step3-error').textContent = '';
    });
    ratingContainer.appendChild(btn);
  }
  container.appendChild(ratingContainer);

  document.getElementById('candidate-progress').textContent = `${idx+1} / ${candidates.length}`;
  document.getElementById('step3-error').textContent = '';
}

// ----- ОТПРАВКА В GOOGLE SHEETS (С ИМЕНАМИ И ВОЗРАСТОМ) -----
async function sendDataToGoogleSheets() {
  // Формируем массив объектов с данными каждого кандидата
  const candidatesData = userData.candidates.map((c, index) => ({
    name: c.name,
    age: c.age,
    rating: c.rating || 0
  }));

  const payload = {
    age: userData.age,
    gender: userData.gender,
    selfRating: userData.selfRating,
    candidates: candidatesData   // теперь передаём массив объектов
  };

  // ⚠️ ЗАМЕНИТЕ НА ВАШ URL ИЗ APPS SCRIPT
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx_Uj6wPq7gcfbVTaSO9duzMb6gbLOf3eG5cImhPw20TX9qfltO6g8k0NpEHjoSj-Cm/exec';

  try {
    await fetch(SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    showStep('step4');
  } catch (error) {
    alert('Ошибка отправки. Попробуйте ещё раз.');
    console.error(error);
  }
}

// ----- ИНИЦИАЛИЗАЦИЯ -----
document.addEventListener('DOMContentLoaded', async function () {
  const loaded = await loadManifest();
  if (!loaded) {
    // Без манифеста дальше не работаем
    return;
  }

  renderRatingButtons('self-rating-buttons');

  document.getElementById('step1-next').addEventListener('click', function () {
    const ageInput = document.getElementById('age');
    const age = parseInt(ageInput.value);
    const genderEl = document.querySelector('input[name="gender"]:checked');
    const errorDiv = document.getElementById('step1-error');

    if (!age || age < 14 || age > 65) {
      errorDiv.textContent = 'Введите корректный возраст (14–65)';
      return;
    }
    if (!genderEl) {
      errorDiv.textContent = 'Выберите пол';
      return;
    }
    errorDiv.textContent = '';
    userData.age = age;
    userData.gender = genderEl.value;

    const candidates = selectCandidates(age, userData.gender);
    if (candidates.length === 0) {
      alert('Нет подходящих кандидатов. Добавьте фото в папку.');
      return;
    }
    userData.candidates = candidates;
    userData.candidateIndex = 0;
    showStep('step2');
  });

  document.getElementById('step2-next').addEventListener('click', function () {
    const selfRating = document.getElementById('self-rating-buttons').dataset.selected;
    if (!selfRating) {
      document.getElementById('step2-error').textContent = 'Выберите оценку от 1 до 10';
      return;
    }
    userData.selfRating = parseInt(selfRating);
    document.getElementById('step2-error').textContent = '';
    showCandidate();
    showStep('step3');
  });

  document.getElementById('step3-next').addEventListener('click', function () {
    const current = userData.candidates[userData.candidateIndex];
    const container = document.getElementById('candidate-rating-buttons');
    if (!container || !container.dataset.selected) {
      document.getElementById('step3-error').textContent = 'Оцените кандидата';
      return;
    }
    current.rating = parseInt(container.dataset.selected);
    document.getElementById('step3-error').textContent = '';

    userData.candidateIndex++;
    if (userData.candidateIndex < userData.candidates.length) {
      showCandidate();
    } else {
      sendDataToGoogleSheets();
    }
  });
});


