/**
 * Lampa View - Performance Optimization для слабых устройств
 * 
 * Подключай ПОСЛЕ main.js
 * <script src="main.js"></script>
 * <script src="main_optimized.js"></script>
 */

(function() {
    'use strict';
    
    if (window.lampaViewOptimized) return;
    window.lampaViewOptimized = true;
    
    console.log('[Lampa Perf] Applying progressive card rendering...');
    
    // Перехватываем Lampa.Scroll.render для пакетного рендеринга
    function patchScroll() {
        if (!window.Lampa || !window.Lampa.Scroll) return false;
        
        const OriginalScroll = window.Lampa.Scroll;
        
        // Обёртка для Scroll
        window.Lampa.Scroll = function(params) {
            const scroll = new OriginalScroll(params);
            const originalAppend = scroll.append;
            
            // Флаг: идёт ли массовое добавление (главный экран)
            let batchMode = false;
            let batchQueue = [];
            let batchRafId = null;
            let batchIndex = 0;
            
            const BATCH_SIZE = 10; // По 10 карточек за раз
            const BATCH_DELAY = 20; // 20мс между пакетами
            
            // Перехватываем append
            scroll.append = function(item) {
                if (batchMode) {
                    batchQueue.push(item);
                    return;
                }
                return originalAppend.call(this, item);
            };
            
            // Метод для старта пакетного режима
            scroll.startBatchRender = function() {
                batchMode = true;
                batchQueue = [];
                batchIndex = 0;
            };
            
            // Метод для завершения и запуска рендера
            scroll.commitBatchRender = function() {
                batchMode = false;
                
                if (batchQueue.length === 0) return;
                
                console.log('[Lampa Perf] Batch rendering', batchQueue.length, 'cards');
                
                const renderBatch = () => {
                    if (batchIndex >= batchQueue.length) {
                        console.log('[Lampa Perf] Batch complete');
                        return;
                    }
                    
                    const end = Math.min(batchIndex + BATCH_SIZE, batchQueue.length);
                    for (let i = batchIndex; i < end; i++) {
                        originalAppend.call(scroll, batchQueue[i]);
                    }
                    batchIndex = end;
                    
                    if (batchIndex < batchQueue.length) {
                        batchRafId = requestAnimationFrame(() => {
                            setTimeout(renderBatch, BATCH_DELAY);
                        });
                    }
                };
                
                // Стартуем с небольшой задержкой
                setTimeout(renderBatch, 50);
            };
            
            // Перехватываем destroy для очистки
            const originalDestroy = scroll.destroy;
            scroll.destroy = function() {
                if (batchRafId) {
                    cancelAnimationFrame(batchRafId);
                    batchRafId = null;
                }
                batchQueue = [];
                return originalDestroy ? originalDestroy.call(this) : undefined;
            };
            
            return scroll;
        };
        
        // Копируем статические методы
        for (let key in OriginalScroll) {
            if (OriginalScroll.hasOwnProperty(key)) {
                window.Lampa.Scroll[key] = OriginalScroll[key];
            }
        }
        
        return true;
    }
    
    // Перехватываем создание Activity для активации batch-режима
    function patchActivity() {
        if (!window.Lampa || !window.Lampa.Activity) return false;
        
        const originalPush = window.Lampa.Activity.push;
        
        window.Lampa.Activity.push = function(activity) {
            if (!activity) return originalPush.call(this, activity);
            
            // Перехватываем create
            if (activity.create) {
                const originalCreate = activity.create;
                activity.create = function() {
                    const result = originalCreate.apply(this, arguments);
                    
                    // Если есть scroll и items — применяем batch-рендеринг
                    if (this.scroll && Array.isArray(this.items) && this.items.length > 20) {
                        console.log('[Lampa Perf] Detected', this.items.length, 'items — enabling batch mode');
                        
                        if (typeof this.scroll.startBatchRender === 'function') {
                            this.scroll.startBatchRender();
                            
                            // Даём время на инициализацию, потом коммитим
                            setTimeout(() => {
                                if (this.scroll && typeof this.scroll.commitBatchRender === 'function') {
                                    this.scroll.commitBatchRender();
                                }
                            }, 10);
                        }
                    }
                    
                    return result;
                };
            }
            
            return originalPush.call(this, activity);
        };
        
        return true;
    }
    
    // Инициализация
    function init() {
        if (window.Lampa) {
            const scrollPatched = patchScroll();
            const activityPatched = patchActivity();
            console.log('[Lampa Perf] Patches applied:', { scrollPatched, activityPatched });
        } else {
            console.warn('[Lampa Perf] Lampa not found — waiting...');
            setTimeout(init, 100);
        }
    }
    
    // Запуск после загрузки
    if (window.appready) {
        init();
    } else if (window.Lampa && window.Lampa.Listener) {
        window.Lampa.Listener.follow('app', function(e) {
            if (e.type === 'ready') init();
        });
    } else {
        // Fallback
        setTimeout(init, 500);
    }
    
})();
