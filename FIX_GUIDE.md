# Решение проблемы с торможением на слабых TV

## Доступные решения (от самого простого к сложному)

### ✅ РЕШЕНИЕ 1: Используй пропатченный main.js (РЕКОМЕНДУЕТСЯ)

Создан файл **`main_patched.js`** — это оригинальный `main.js`, где `forEach` заменён на пакетный рендеринг прямо в коде.

**Как использовать:**
1. Переименуй `main.js` → `main_old.js`
2. Переименуй `main_patched.js` → `main.js`
3. Перезагрузи Lampa

**Что изменилось:**
```javascript
// БЫЛО: все карточки сразу
(t.items||[]).forEach(ae)

// СТАЛО: первые 12 сразу, остальные по 8 штук с задержкой 16мс
// (см. код в main_patched.js)
```

---

### ✅ РЕШЕНИЕ 2: Агрессивная оптимизация (для очень слабых устройств)

Используй **`performance_boost.js`** — он отключает тяжёлые CSS-эффекты и оптимизирует загрузку.

**Как использовать:**
```html
<!-- Подключи ПЕРЕД main.js -->
<script src="performance_boost.js"></script>
<script src="main.js"></script>
```

**Что делает:**
- ❌ Отключает `backdrop-filter` (самый тяжёлый CSS-эффект)
- ❌ Убирает тени и blur
- ⚡ Упрощает анимации
- 🖼️ Снижает качество изображений (с /original/ на /w500/)
- 👁️ Включает виртуализацию (скрытие невидимых карточек)
- 🐌 Throttling scroll-событий

---

### ✅ РЕШЕНИЕ 3: Комбо (максимальная производительность)

Используй оба патча вместе:

```html
<script src="performance_boost.js"></script>
<script src="main_patched.js"></script> <!-- вместо main.js -->
```

---

## Если ничего не помогло

### Вариант А: Уменьши количество карточек

В настройках Lampa:
- Ограничь количество элементов на главной (10-20 вместо 50+)
- Отключи автозагрузку следующих страниц

### Вариант Б: Отключи Lampa View полностью

Если проблема именно в `main.js`:
1. Удали `main.js`
2. Используй стандартный интерфейс Lampa без плагина

### Вариант В: Проверь lampa-fix-4.js

Уже оптимизирован:
- Интервал увеличен с 500мс → 1000мс
- Добавлена ранняя проверка `hasAnyVideo()` — если нет видео, весь тяжёлый код пропускается
- Кеширование `.navigation-bar`

---

## Как проверить, что патчи работают

Открой консоль (F12) и загрузи главную страницу:

### С performance_boost.js:
```
[Perf Boost] Initializing aggressive optimizations...
[Perf Boost] CSS optimizations applied
[Perf Boost] Scroll virtualization enabled
[Perf Boost] All optimizations initialized
```

### С main_patched.js:
Карточки должны появляться постепенно:
- Первые 12 — мгновенно
- Остальные — порциями с видимой задержкой

---

## Что именно было исправлено

### В main.js / main_patched.js:
**Строка 2206463:**
```javascript
// ОРИГИНАЛ (синхронный forEach — блокирует поток)
(t.items||[]).forEach(ae)

// ИСПРАВЛЕНИЕ (progressive rendering)
(function(){
    var items = t.items||[], idx = 0;
    
    function batch() {
        if (idx >= items.length) return;
        var end = Math.min(idx + 8, items.length);
        for (var i = idx; i < end; i++) ae(items[i]);
        idx = end;
        if (idx < items.length) {
            requestAnimationFrame(function(){
                setTimeout(batch, 16)
            });
        }
    }
    
    if (items.length > 20) {
        // Первые 12 — сразу
        for (var i = 0; i < Math.min(12, items.length); i++) ae(items[i]);
        idx = 12;
        setTimeout(batch, 50);
    } else {
        items.forEach(ae);
    }
})()
```

### В lampa-fix-4.js:
- `setInterval(500)` → `setInterval(1000)`
- Добавлен `hasAnyVideo()` — ранний выход без вызова тяжёлого `getBoundingClientRect()`
- Кеш `.navigation-bar` — `querySelectorAll` только один раз

---

## Параметры для экспериментов

В `main_patched.js` (если хочешь подстроить):

```javascript
var end = Math.min(idx + 8, items.length);  // 8 — размер пакета
//                      ↑ измени на 5 для очень слабых TV
//                      ↑ измени на 12 для средних

setTimeout(batch, 16);  // 16мс — задержка между пакетами
//                ↑ увеличь до 30 для слабых
//                ↑ уменьши до 10 для средних

for (var i = 0; i < Math.min(12, items.length); i++)
//                              ↑ первый пакет (мгновенно)
// уменьши до 8 для слабых TV
```

---

## Итоговая рекомендация

**Для слабых TV (1-2 ГБ RAM, старые SoC):**
```html
<script src="performance_boost.js"></script>
<script src="main_patched.js"></script>
```

+ В `main_patched.js` измени параметры:
```javascript
var end = Math.min(idx + 5, items.length);  // было 8
setTimeout(batch, 30);  // было 16
for (var i = 0; i < Math.min(8, items.length); i++)  // было 12
```

**Для средних TV (2-4 ГБ RAM):**
```html
<script src="main_patched.js"></script>  <!-- без performance_boost -->
```

**Если всё ещё тормозит:**
Проблема может быть не в плагине, а в:
- Медленном интернете (долгая загрузка картинок)
- Слабом GPU (даже простой CSS тяжёл)
- Старой версии браузера/WebView

В этом случае лучше отключить `main.js` полностью и использовать стандартный интерфейс Lampa.
