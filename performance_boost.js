/**
 * Агрессивная оптимизация производительности для Lampa на слабых устройствах
 * Подключать ПЕРЕД main.js
 */

(function() {
    'use strict';
    
    if (window.lampaPerformanceBoost) return;
    window.lampaPerformanceBoost = true;
    
    console.log('[Perf Boost] Initializing aggressive optimizations...');
    
    // 1. ОТКЛЮЧАЕМ ТЯЖЁЛЫЕ CSS-ЭФФЕКТЫ
    const disableExpensiveCSS = () => {
        const style = document.createElement('style');
        style.id = 'perf-boost-css';
        style.textContent = `
            /* Отключаем backdrop-filter — самый тяжёлый эффект */
            * {
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
            }
            
            /* Упрощаем тени */
            * {
                box-shadow: none !important;
                text-shadow: none !important;
            }
            
            /* Отключаем сложные переходы */
            .card, .item, [class*="card"], [class*="item"] {
                transition: opacity 0.15s ease !important;
                transform: none !important;
            }
            
            /* Отключаем анимации при hover */
            .card:hover, .item:hover, [class*="card"]:hover, [class*="item"]:hover {
                transform: none !important;
            }
            
            /* Упрощаем hero-фон */
            .nova-hero__bg, .pt-hero__bg, [class*="hero__bg"] {
                filter: none !important;
                backdrop-filter: none !important;
            }
            
            /* Отключаем blur у всех оверлеев */
            [class*="overlay"], [class*="shade"], [class*="backdrop"] {
                backdrop-filter: none !important;
                filter: none !important;
            }
            
            /* Ускоряем скроллинг */
            * {
                scroll-behavior: auto !important;
            }
            
            /* Упрощаем изображения */
            img {
                image-rendering: auto !important;
            }
        `;
        document.head.appendChild(style);
        console.log('[Perf Boost] CSS optimizations applied');
    };
    
    // 2. ЛЕНИВАЯ ЗАГРУЗКА ИЗОБРАЖЕНИЙ
    const lazyLoadImages = () => {
        const originalImage = window.Image;
        
        window.Image = function() {
            const img = new originalImage();
            const originalSrcSetter = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src').set;
            
            // Перехватываем установку src
            Object.defineProperty(img, 'src', {
                get() {
                    return this.getAttribute('src');
                },
                set(value) {
                    if (!this._lazyLoaded && value) {
                        this._lazyLoaded = true;
                        
                        // Если изображение за пределами viewport — откладываем загрузку
                        if (typeof IntersectionObserver !== 'undefined') {
                            const observer = new IntersectionObserver((entries) => {
                                entries.forEach(entry => {
                                    if (entry.isIntersecting) {
                                        originalSrcSetter.call(this, value);
                                        observer.disconnect();
                                    }
                                });
                            }, { rootMargin: '200px' });
                            
                            if (this.parentElement) {
                                observer.observe(this);
                            } else {
                                // Если еще не в DOM — ставим обычно
                                originalSrcSetter.call(this, value);
                            }
                        } else {
                            // Fallback без IntersectionObserver
                            originalSrcSetter.call(this, value);
                        }
                    } else {
                        originalSrcSetter.call(this, value);
                    }
                }
            });
            
            return img;
        };
        
        console.log('[Perf Boost] Lazy image loading enabled');
    };
    
    // 3. ТРОТЛИНГ СКРОЛЛ-СОБЫТИЙ
    const throttleScrollEvents = () => {
        let scrollTimer = null;
        let isScrolling = false;
        
        const originalAddEventListener = EventTarget.prototype.addEventListener;
        
        EventTarget.prototype.addEventListener = function(type, listener, options) {
            if (type === 'scroll' && !listener._throttled) {
                const throttledListener = function(event) {
                    if (!isScrolling) {
                        isScrolling = true;
                        listener.call(this, event);
                        
                        clearTimeout(scrollTimer);
                        scrollTimer = setTimeout(() => {
                            isScrolling = false;
                        }, 50); // 20fps для scroll-событий
                    }
                };
                throttledListener._throttled = true;
                return originalAddEventListener.call(this, type, throttledListener, options);
            }
            
            return originalAddEventListener.call(this, type, listener, options);
        };
        
        console.log('[Perf Boost] Scroll event throttling enabled');
    };
    
    // 4. ОПТИМИЗАЦИЯ RAF (requestAnimationFrame)
    const optimizeRAF = () => {
        const originalRAF = window.requestAnimationFrame;
        let rafQueue = [];
        let rafScheduled = false;
        
        window.requestAnimationFrame = function(callback) {
            rafQueue.push(callback);
            
            if (!rafScheduled) {
                rafScheduled = true;
                return originalRAF(() => {
                    rafScheduled = false;
                    const queue = rafQueue.slice();
                    rafQueue = [];
                    
                    // Выполняем по 3 колбэка за фрейм
                    for (let i = 0; i < Math.min(3, queue.length); i++) {
                        try {
                            queue[i](performance.now());
                        } catch(e) {
                            console.error('[Perf Boost] RAF error:', e);
                        }
                    }
                    
                    // Остальные в следующий фрейм
                    if (queue.length > 3) {
                        rafQueue = queue.slice(3).concat(rafQueue);
                        window.requestAnimationFrame(() => {});
                    }
                });
            }
            
            return rafQueue.length;
        };
        
        console.log('[Perf Boost] RAF optimization enabled');
    };
    
    // 5. ВИРТУАЛИЗАЦИЯ СКРОЛЛА
    const virtualizeScroll = () => {
        // Перехватываем Lampa.Scroll после его создания
        const checkLampa = () => {
            if (!window.Lampa || !window.Lampa.Scroll) {
                setTimeout(checkLampa, 100);
                return;
            }
            
            const OriginalScroll = window.Lampa.Scroll;
            
            window.Lampa.Scroll = function(params) {
                const scroll = new OriginalScroll(params);
                const originalAppend = scroll.append;
                const items = [];
                let container = null;
                let observer = null;
                
                // Перехватываем append
                scroll.append = function(item) {
                    items.push(item);
                    
                    if (!container) {
                        container = scroll.render ? scroll.render() : null;
                    }
                    
                    // Если элементов больше 30 — включаем виртуализацию
                    if (items.length > 30 && container && typeof IntersectionObserver !== 'undefined') {
                        // Добавляем элемент, но скрываем его
                        const result = originalAppend.call(this, item);
                        
                        if (item && item.classList) {
                            item.style.display = 'none';
                            
                            // Создаём observer для показа элемента при приближении
                            if (!observer) {
                                observer = new IntersectionObserver((entries) => {
                                    entries.forEach(entry => {
                                        if (entry.isIntersecting) {
                                            entry.target.style.display = '';
                                        }
                                    });
                                }, { rootMargin: '300px' });
                            }
                            
                            observer.observe(item);
                        }
                        
                        return result;
                    }
                    
                    return originalAppend.call(this, item);
                };
                
                // Перехватываем destroy
                const originalDestroy = scroll.destroy;
                scroll.destroy = function() {
                    if (observer) {
                        observer.disconnect();
                        observer = null;
                    }
                    items.length = 0;
                    return originalDestroy ? originalDestroy.call(this) : undefined;
                };
                
                return scroll;
            };
            
            // Копируем статические свойства
            for (let key in OriginalScroll) {
                if (OriginalScroll.hasOwnProperty(key)) {
                    window.Lampa.Scroll[key] = OriginalScroll[key];
                }
            }
            
            console.log('[Perf Boost] Scroll virtualization enabled');
        };
        
        checkLampa();
    };
    
    // 6. УМЕНЬШАЕМ КАЧЕСТВО ИЗОБРАЖЕНИЙ НА ЛЕТУ
    const reduceImageQuality = () => {
        // Перехватываем все запросы изображений
        const originalFetch = window.fetch;
        
        window.fetch = function(url, options) {
            if (typeof url === 'string' && /\.(jpg|jpeg|png|webp)/i.test(url)) {
                // Если в URL можно изменить размер — делаем это
                if (url.includes('tmdb.org') || url.includes('image.tmdb')) {
                    // TMDB: меняем /original/ на /w500/
                    url = url.replace('/original/', '/w500/');
                    url = url.replace('/w780/', '/w500/');
                }
            }
            
            return originalFetch.call(this, url, options);
        };
        
        console.log('[Perf Boost] Image quality reduction enabled');
    };
    
    // ЗАПУСК ВСЕХ ОПТИМИЗАЦИЙ
    const init = () => {
        disableExpensiveCSS();
        
        // Эти патчи применяем только на действительно слабых устройствах
        const isWeakDevice = () => {
            // Определяем слабое устройство по различным признакам
            const hardwareConcurrency = navigator.hardwareConcurrency || 2;
            const memory = navigator.deviceMemory || 2;
            const isOldBrowser = !window.IntersectionObserver || !window.requestIdleCallback;
            
            return hardwareConcurrency <= 2 || memory <= 2 || isOldBrowser;
        };
        
        if (isWeakDevice()) {
            console.log('[Perf Boost] Weak device detected — applying aggressive optimizations');
            lazyLoadImages();
            throttleScrollEvents();
            reduceImageQuality();
            // optimizeRAF(); // Может ломать анимации — включать только в крайнем случае
        }
        
        virtualizeScroll();
        
        console.log('[Perf Boost] All optimizations initialized');
    };
    
    // Запускаем немедленно
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    
})();
