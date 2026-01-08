// Content script that runs on all pages to extract context and interact with the DOM

// Visual feedback for clicks
function highlightElement(element: Element, coordinates: { x: number; y: number }) {
  const originalOutline = (element as HTMLElement).style.outline;
  const originalBg = (element as HTMLElement).style.backgroundColor;

  (element as HTMLElement).style.outline = '3px solid #007AFF';
  (element as HTMLElement).style.backgroundColor = 'rgba(0, 122, 255, 0.1)';

  // Create a visual click indicator at the coordinates
  const indicator = document.createElement('div');
  indicator.style.cssText = `
    position: fixed;
    left: ${coordinates.x}px;
    top: ${coordinates.y}px;
    width: 20px;
    height: 20px;
    margin-left: -10px;
    margin-top: -10px;
    border-radius: 50%;
    background: rgba(0, 122, 255, 0.5);
    border: 2px solid #007AFF;
    pointer-events: none;
    z-index: 999999;
    animation: atlasClickPulse 0.6s ease-out;
  `;

  // Add animation keyframes if not already present
  if (!document.getElementById('atlas-click-animation')) {
    const style = document.createElement('style');
    style.id = 'atlas-click-animation';
    style.textContent = `
      @keyframes atlasClickPulse {
        0% { transform: scale(1); opacity: 1; }
        100% { transform: scale(2.5); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(indicator);

  setTimeout(() => {
    (element as HTMLElement).style.outline = originalOutline;
    (element as HTMLElement).style.backgroundColor = originalBg;
    indicator.remove();
  }, 600);
}

/**
 * Show blue automation border around viewport, click shield, and emergency stop button.
 * Indicates AI is actively controlling this tab and protects the session.
 */
function showAutomationBorder(): void {
  // Remove existing overlays if any
  hideAutomationBorder();

  // 1. CLICK BLOCKER (SHIELD)
  // Transparent overlay that catches all physical clicks to prevent user interference
  const shield = document.createElement('div');
  shield.id = 'atlas-click-blocker';
  shield.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    pointer-events: auto;
    z-index: 2147483645;
    background: transparent;
    cursor: wait;
  `;
  document.body.appendChild(shield);

  // 2. EMERGENCY STOP BUTTON
  // Floating button for the user to halt automation immediately tasks
  const stopButton = document.createElement('button');
  stopButton.id = 'atlas-stop-button';
  stopButton.innerHTML = `
    <span style="font-weight: bold; margin-right: 8px;">🛑</span> STOP AI AGENT
  `;
  stopButton.style.cssText = `
    position: fixed;
    bottom: 30px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 2147483647;
    background: #EF4444;
    color: white;
    border: 2px solid rgba(255, 255, 255, 0.2);
    padding: 12px 24px;
    border-radius: 9999px;
    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 10px rgba(239, 68, 68, 0.5);
    pointer-events: auto;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    display: flex;
    align-items: center;
    justify-content: center;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  `;

  stopButton.onmouseover = () => {
    stopButton.style.background = '#DC2626';
    stopButton.style.transform = 'translateX(-50%) translateY(-2px)';
    stopButton.style.boxShadow = '0 6px 25px rgba(0, 0, 0, 0.4), 0 0 15px rgba(239, 68, 68, 0.7)';
  };
  stopButton.onmouseout = () => {
    stopButton.style.background = '#EF4444';
    stopButton.style.transform = 'translateX(-50%)';
    stopButton.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 10px rgba(239, 68, 68, 0.5)';
  };

  stopButton.onclick = (e) => {
    e.stopPropagation();
    console.log('[Atlas] User clicked emergency STOP');
    chrome.runtime.sendMessage({ type: 'STOP_AUTOMATION' });
    stopButton.innerHTML = 'STOPPING...';
    stopButton.style.opacity = '0.7';
    stopButton.disabled = true;
  };

  document.body.appendChild(stopButton);

  // 3. THE BORDER (EXISTING)
  const border = document.createElement('div');
  border.id = 'atlas-automation-border';
  border.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    pointer-events: none;
    z-index: 2147483646;
    border: 5px solid rgba(59, 130, 246, 0.8);
    box-shadow: 
      inset 0 0 25px rgba(59, 130, 246, 0.4),
      0 0 25px rgba(59, 130, 246, 0.4);
    animation: atlasAutomationPulse 2s ease-in-out infinite;
  `;

  // Add pulsing animation
  if (!document.getElementById('atlas-automation-style')) {
    const style = document.createElement('style');
    style.id = 'atlas-automation-style';
    style.textContent = `
      @keyframes atlasAutomationPulse {
        0%, 100% {
          border-color: rgba(59, 130, 246, 0.8);
          box-shadow: 
            inset 0 0 25px rgba(59, 130, 246, 0.4),
            0 0 25px rgba(59, 130, 246, 0.4);
        }
        50% {
          border-color: rgba(59, 130, 246, 1);
          box-shadow: 
            inset 0 0 40px rgba(59, 130, 246, 0.6),
            0 0 40px rgba(59, 130, 246, 0.6);
        }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(border);

  console.log('[Atlas] Automation border and safety UI shown');
}

/**
 * Hide automation border and safety UI components
 */
function hideAutomationBorder(): void {
  const border = document.getElementById('atlas-automation-border');
  if (border) border.remove();

  const shield = document.getElementById('atlas-click-blocker');
  if (shield) shield.remove();

  const stopButton = document.getElementById('atlas-stop-button');
  if (stopButton) stopButton.remove();
}

/**
 * Show red AI cursor at specific coordinates
 * Indicates where the AI is about to click
 */
function showAICursor(x: number, y: number): void {
  // Remove existing cursor if any
  hideAICursor();

  const cursor = document.createElement('div');
  cursor.id = 'atlas-ai-cursor';
  cursor.innerHTML = `
    <svg width="32" height="32" viewBox="0 0 32 32" style="transform: translate(-4px, -4px);">
      <!-- Red arrow pointer -->
      <path d="M 4 4 L 4 24 L 12 18 L 16 28 L 20 26 L 16 16 L 24 16 Z" 
            fill="#EF4444" 
            stroke="#DC2626" 
            stroke-width="1.5"
            filter="url(#glow)"/>
      <!-- Glow effect -->
      <defs>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      <!-- Crosshair at tip -->
      <circle cx="4" cy="4" r="3" fill="none" stroke="#EF4444" stroke-width="1.5" opacity="0.8"/>
    </svg>
  `;

  cursor.style.cssText = `
    position: fixed;
    left: ${x}px;
    top: ${y}px;
    pointer-events: none;
    z-index: 2147483647;
    animation: atlasCursorAppear 0.3s ease-out, atlasCursorPulse 1s ease-in-out infinite;
    filter: drop-shadow(0 2px 8px rgba(239, 68, 68, 0.5));
  `;

  // Add animation styles
  if (!document.getElementById('atlas-cursor-style')) {
    const style = document.createElement('style');
    style.id = 'atlas-cursor-style';
    style.textContent = `
      @keyframes atlasCursorAppear {
        0% {
          opacity: 0;
          transform: scale(0.5);
        }
        100% {
          opacity: 1;
          transform: scale(1);
        }
      }
      
      @keyframes atlasCursorPulse {
        0%, 100% {
          transform: scale(1);
          opacity: 1;
        }
        50% {
          transform: scale(1.1);
          opacity: 0.8;
        }
      }
      
      @keyframes atlasCursorDisappear {
        0% {
          opacity: 1;
          transform: scale(1);
        }
        100% {
          opacity: 0;
          transform: scale(0.5);
        }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(cursor);

  console.log(`[Atlas] AI cursor shown at (${x}, ${y})`);
}

/**
 * Hide AI cursor
 */
function hideAICursor(): void {
  const cursor = document.getElementById('atlas-ai-cursor');
  if (cursor) {
    // Fade out animation
    cursor.style.animation = 'atlasCursorDisappear 0.3s ease-out forwards';
    setTimeout(() => cursor.remove(), 300);
  }
}

// Global setting for cursor persistence (set by settings update message)
let persistAICursor = false;

/**
 * Show AI cursor briefly, then hide after delay (unless persist is enabled)
 */
function showAICursorTemporarily(x: number, y: number, durationMs: number = 1500): void {
  showAICursor(x, y);
  // Only auto-hide if persist mode is disabled
  if (!persistAICursor) {
    setTimeout(() => hideAICursor(), durationMs);
  }
}

/**
 * Hide automation overlays temporarily for clean screenshots
 */
function hideAutomationOverlaysForScreenshot(): void {
  const border = document.getElementById('atlas-automation-border');
  const cursor = document.getElementById('atlas-ai-cursor');

  if (border) border.style.display = 'none';
  if (cursor) cursor.style.display = 'none';

  console.log('[Atlas] Overlays hidden for screenshot');
}

/**
 * Restore automation overlays after screenshot
 */
function restoreAutomationOverlays(): void {
  const border = document.getElementById('atlas-automation-border');
  const cursor = document.getElementById('atlas-ai-cursor');

  if (border) border.style.display = '';
  if (cursor) cursor.style.display = '';

  console.log('[Atlas] Overlays restored after screenshot');
}

interface PageContext {
  url: string;
  title: string;
  textContent: string;
  links: Array<{ text: string; href: string }>;
  images: Array<{ alt: string; src: string }>;
  forms: Array<{ id: string; action: string; inputs: Array<{ name: string; type: string }> }>;
  metadata: {
    description?: string;
    keywords?: string;
    author?: string;
  };
  viewport: {
    width: number;
    height: number;
    scrollX: number;
    scrollY: number;
    devicePixelRatio: number;
  };
}

// Extract comprehensive page context
function extractPageContext(): PageContext {
  const links = Array.from(document.querySelectorAll('a')).slice(0, 50).map(a => ({
    text: a.textContent?.trim() || '',
    href: a.href
  }));

  const images = Array.from(document.querySelectorAll('img')).slice(0, 20).map(img => ({
    alt: img.alt,
    src: img.src
  }));

  const forms = Array.from(document.querySelectorAll('form')).map(form => ({
    id: form.id,
    action: form.action,
    inputs: Array.from(form.querySelectorAll('input, textarea, select')).map(input => ({
      name: (input as HTMLInputElement).name,
      type: (input as HTMLInputElement).type || 'text'
    }))
  }));

  const getMetaContent = (name: string): string | undefined => {
    const meta = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
    return meta?.getAttribute('content') || undefined;
  };

  // === ENHANCED: Discover ALL interactive elements with position awareness ===
  const { allElements, elementsSummary } = extractAllInteractiveElements();

  return {
    url: window.location.href,
    title: document.title,
    textContent: document.body.innerText.slice(0, 10000), // Limit to 10k chars
    links,
    images,
    forms,
    metadata: {
      description: getMetaContent('description') || getMetaContent('og:description'),
      keywords: getMetaContent('keywords'),
      author: getMetaContent('author')
    },
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      devicePixelRatio: window.devicePixelRatio
    },
    allElements,
    elementsSummary
  };
}

/**
 * Extract ALL interactive elements on the page with position awareness
 * Returns elements categorized by their position relative to viewport
 */
function extractAllInteractiveElements(): {
  allElements: any[];
  elementsSummary: any;
} {
  // Query all potentially interactive elements
  const selectors = [
    'button',
    'a[href]',
    'input',
    'textarea',
    'select',
    '[role="button"]',
    '[role="link"]',
    '[role="textbox"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="searchbox"]',
    '[role="combobox"]',
    '[onclick]',
    '[tabindex]:not([tabindex="-1"])'
  ];

  const elements = document.querySelectorAll(selectors.join(', '));
  const allElements: any[] = [];

  let visibleCount = 0;
  let aboveCount = 0;
  let belowCount = 0;
  let leftCount = 0;
  let rightCount = 0;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;

  elements.forEach((el, idx) => {
    const htmlEl = el as HTMLElement;
    const rect = htmlEl.getBoundingClientRect();

    // Skip tiny or invisible elements
    if (rect.width < 3 || rect.height < 3) return;

    const style = window.getComputedStyle(htmlEl);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return;

    // Determine position relative to viewport
    let position: 'visible' | 'above' | 'below' | 'left' | 'right' = 'visible';
    let distance = 0;

    const isInViewportHorizontally = rect.left >= -50 && rect.right <= viewportWidth + 50;
    const isInViewportVertically = rect.top >= -50 && rect.bottom <= viewportHeight + 50;

    if (!isInViewportVertically) {
      if (rect.bottom < 0) {
        position = 'above';
        distance = Math.abs(rect.bottom);
        aboveCount++;
      } else if (rect.top > viewportHeight) {
        position = 'below';
        distance = rect.top - viewportHeight;
        belowCount++;
      }
    } else if (!isInViewportHorizontally) {
      if (rect.right < 0) {
        position = 'left';
        distance = Math.abs(rect.right);
        leftCount++;
      } else if (rect.left > viewportWidth) {
        position = 'right';
        distance = rect.left - viewportWidth;
        rightCount++;
      }
    } else {
      visibleCount++;
    }

    // Generate selector
    let selector = htmlEl.tagName.toLowerCase();
    if (htmlEl.id) selector += `#${htmlEl.id}`;
    if (htmlEl.className && typeof htmlEl.className === 'string') {
      const classes = htmlEl.className.split(' ').filter(c => c).slice(0, 2);
      if (classes.length) selector += `.${classes.join('.')}`;
    }

    // Set interactive ID for Set-of-Marks lookup during action execution
    const interactiveId = idx + 1;
    htmlEl.setAttribute('data-atlas-element-id', interactiveId.toString());

    // Get text content
    let text = '';
    if (htmlEl instanceof HTMLInputElement || htmlEl instanceof HTMLTextAreaElement) {
      text = htmlEl.placeholder || htmlEl.value || htmlEl.getAttribute('aria-label') || '';
    } else {
      text = htmlEl.textContent?.trim() || htmlEl.getAttribute('aria-label') || '';
    }
    text = text.slice(0, 50);

    allElements.push({
      id: interactiveId,
      tagName: htmlEl.tagName,
      type: (htmlEl as HTMLInputElement).type || undefined,
      text: text,
      selector: selector,
      position: position,
      distance: Math.round(distance),
      bounds: {
        x: Math.round(rect.left + scrollX),
        y: Math.round(rect.top + scrollY),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        centerX: Math.round(rect.left + rect.width / 2),
        centerY: Math.round(rect.top + rect.height / 2)
      },
      attributes: {
        id: htmlEl.id || undefined,
        class: htmlEl.className && typeof htmlEl.className === 'string' ? htmlEl.className : undefined,
        role: htmlEl.getAttribute('role') || undefined,
        ariaLabel: htmlEl.getAttribute('aria-label') || undefined,
        placeholder: (htmlEl as HTMLInputElement).placeholder || undefined,
        href: (htmlEl as HTMLAnchorElement).href || undefined
      }
    });
  });

  // Calculate scrollability
  const scrollableHeight = document.documentElement.scrollHeight;
  const scrollableWidth = document.documentElement.scrollWidth;
  const canScrollUp = scrollY > 0;
  const canScrollDown = scrollY + viewportHeight < scrollableHeight;
  const canScrollLeft = scrollX > 0;
  const canScrollRight = scrollX + viewportWidth < scrollableWidth;

  const elementsSummary = {
    total: allElements.length,
    visible: visibleCount,
    above: aboveCount,
    below: belowCount,
    left: leftCount,
    right: rightCount,
    canScrollUp,
    canScrollDown,
    canScrollLeft,
    canScrollRight,
    scrollableHeight,
    scrollableWidth
  };

  return { allElements, elementsSummary };
}

// Execute actions on the page
async function executePageAction(
  action: string,
  target?: string,
  value?: string,
  selector?: string,
  coordinates?: { x: number; y: number },
  direction?: string,
  amount?: number,
  key?: string,
  keys?: string[],
  destination?: { x: number; y: number }
): Promise<any> {
  try {
    switch (action) {
      case 'click':
        // Support both selector and coordinate-based clicking
        if (selector || target) {
          let elementSelector = selector || target!;

          // Handle specific element Set-of-Marks ID (numeric)
          if (!isNaN(Number(elementSelector))) {
            elementSelector = `[data-atlas-element-id="${elementSelector}"]`;
          }

          const element = document.querySelector(elementSelector);
          if (element) {
            const rect = element.getBoundingClientRect();
            const clickX = rect.left + rect.width / 2;
            const clickY = rect.top + rect.height / 2;

            // SHOW RED AI CURSOR BEFORE CLICKING
            showAICursorTemporarily(clickX, clickY, 1500);

            // Small delay to let user see the cursor
            await new Promise(resolve => setTimeout(resolve, 300));

            ['mousedown', 'mouseup', 'click'].forEach(eventType => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: clickX,
                clientY: clickY
              });
              element.dispatchEvent(event);
            });

            // Visual feedback (blue circle)
            highlightElement(element, coordinates || { x: clickX, y: clickY });

            return { success: true, message: `Clicked element: ${selector || target}`, element: element.tagName };
          }
          return { success: false, message: `Element not found: ${selector || target}` };
        } else if (coordinates) {
          // SHOW RED AI CURSOR BEFORE CLICKING
          showAICursorTemporarily(coordinates.x, coordinates.y, 1500);

          // Small delay to let user see the cursor
          await new Promise(resolve => setTimeout(resolve, 300));

          const element = document.elementFromPoint(coordinates.x, coordinates.y);

          if (element) {
            // Get element position for logging
            const rect = element.getBoundingClientRect();

            // Dispatch full mouse event sequence
            ['mousedown', 'mouseup', 'click'].forEach(eventType => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y
              });
              element.dispatchEvent(event);
            });

            // Visual feedback (blue circle)
            highlightElement(element, coordinates);


            return {
              success: true,
              message: `Clicked at (${coordinates.x}, ${coordinates.y})`,
              element: element.tagName,
              text: element.textContent?.slice(0, 50),
              elementBounds: {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height
              }
            };
          }
          console.error('❌ No element found at coordinates');
          return { success: false, message: `No element found at coordinates (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: 'Target selector or coordinates required for click action' };

      case 'fill':
        if (value) {
          const textToType = value; // Capture value to preserve type narrowing
          let element: HTMLElement | null = null;

          // Try to find element by selector if provided
          if (target && !target.includes(':focus')) {
            element = document.querySelector(target) as HTMLElement;
          }

          // If no element found or selector was for focused elements, use the currently focused element
          if (!element) {
            element = document.activeElement as HTMLElement;
          }

          if (element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' ||
            element.getAttribute('contenteditable') === 'true')) {

            // Click the element first to ensure it receives focus
            const rect = element.getBoundingClientRect();
            const clickX = rect.left + rect.width / 2;
            const clickY = rect.top + rect.height / 2;

            ['mousedown', 'mouseup', 'click'].forEach(eventType => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: clickX,
                clientY: clickY
              });
              element!.dispatchEvent(event);
            });

            // Explicitly focus the element
            element.focus();

            // Return a promise that resolves after a delay to ensure focus is established
            return new Promise<any>((resolve) => {
              setTimeout(() => {
                // Verify element still has focus
                const stillFocused = document.activeElement === element;

                if (!stillFocused) {
                  element!.focus();
                  // Add another small delay after re-focus
                  setTimeout(() => {
                    proceedWithTyping();
                  }, 100);
                } else {
                  proceedWithTyping();
                }

                function proceedWithTyping() {
                  // Clear existing value first
                  if (element!.tagName === 'INPUT' || element!.tagName === 'TEXTAREA') {
                    const inputElement = element as HTMLInputElement;

                    // Clear the value using multiple methods for compatibility
                    inputElement.value = '';

                    // Set the new value using native setter (works with React)
                    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                      window.HTMLInputElement.prototype,
                      'value'
                    )?.set;

                    if (nativeInputValueSetter) {
                      nativeInputValueSetter.call(inputElement, textToType);
                    } else {
                      inputElement.value = textToType;
                    }

                    // Trigger all necessary events for React/Vue/Angular apps
                    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
                    inputElement.dispatchEvent(new Event('change', { bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));


                  } else if (element!.getAttribute('contenteditable') === 'true') {
                    // For contenteditable elements, clear and set text
                    element!.textContent = textToType;
                    element!.dispatchEvent(new Event('input', { bubbles: true }));
                    element!.dispatchEvent(new Event('change', { bubbles: true }));
                  }

                  resolve({
                    success: true,
                    message: `Typed "${textToType}" into ${element!.tagName}`,
                    element: element!.tagName
                  });
                }
              }, 300); // 300ms delay after focus to ensure it's established
            });
          }

          console.error('❌ Element not typeable:', element?.tagName, element);
          return {
            success: false,
            message: element ? `Element ${element.tagName} is not typeable` : `No focused element found. Try clicking on the input field first.`
          };
        }
        return { success: false, message: 'Value required for fill action' };

      case 'scroll':
        if (direction === 'top' || target === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return { success: true, message: 'Scrolled to top' };
        } else if (direction === 'bottom' || target === 'bottom') {
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
          return { success: true, message: 'Scrolled to bottom' };
        } else if (direction === 'up') {
          window.scrollBy({ top: -(amount || 300), behavior: 'smooth' });
          return { success: true, message: `Scrolled up by ${amount || 300}px` };
        } else if (direction === 'down') {
          window.scrollBy({ top: (amount || 300), behavior: 'smooth' });
          return { success: true, message: `Scrolled down by ${amount || 300}px` };
        } else if (selector || target) {
          const element = document.querySelector(selector || target!);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return { success: true, message: `Scrolled to: ${selector || target}` };
          }
          return { success: false, message: `Element not found: ${selector || target}` };
        }
        return { success: true, message: 'Scrolled' };

      case 'keyboard_type':
        // Simulate actual keyboard typing character by character into the focused element
        // This mimics the Python playwright keyboard.type() behavior
        if (value) {
          const textToType = value;
          const focusedEl = document.activeElement;

          if (!focusedEl) {
            return { success: false, message: 'No element has focus. Click on an input field first.' };
          }


          // Check if it's a typeable element
          const isInput = focusedEl.tagName === 'INPUT';
          const isTextarea = focusedEl.tagName === 'TEXTAREA';
          const isContentEditable = focusedEl.getAttribute('contenteditable') === 'true';

          if (!isInput && !isTextarea && !isContentEditable) {
            return { success: false, message: `Element ${focusedEl.tagName} is not typeable. Click on an input field first.` };
          }

          // Type each character one by one
          for (let i = 0; i < textToType.length; i++) {
            const char = textToType[i];

            // Dispatch keyboard events for this character
            const keyEventInit: KeyboardEventInit = {
              key: char,
              code: char === ' ' ? 'Space' : `Key${char.toUpperCase()}`,
              bubbles: true,
              cancelable: true
            };

            focusedEl.dispatchEvent(new KeyboardEvent('keydown', keyEventInit));
            focusedEl.dispatchEvent(new KeyboardEvent('keypress', keyEventInit));

            // Update the value directly (simpler approach that works for all input types)
            if (isInput || isTextarea) {
              const inputEl = focusedEl as HTMLInputElement | HTMLTextAreaElement;

              // Simply set the value directly (works for Google search and most inputs)
              inputEl.value = inputEl.value + char;

              // Dispatch input event for each character (for React/Vue/Angular)
              inputEl.dispatchEvent(new Event('input', { bubbles: true }));
              inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            } else if (isContentEditable) {
              // For contenteditable, append the character
              focusedEl.textContent = (focusedEl.textContent || '') + char;
              focusedEl.dispatchEvent(new Event('input', { bubbles: true }));
            }

            focusedEl.dispatchEvent(new KeyboardEvent('keyup', keyEventInit));
          }

          return {
            success: true,
            message: `Typed "${textToType}" into ${focusedEl.tagName}`,
            element: focusedEl.tagName
          };
        }
        return { success: false, message: 'Value required for keyboard_type action' };

      case 'press_key':
        // Press a specific key on the currently focused element
        const keyToPress = (key || value || target || 'Enter') as string;
        const focusedElement = document.activeElement;

        if (focusedElement) {
          const keyEventInit: KeyboardEventInit = {
            key: keyToPress,
            code: keyToPress === 'Enter' ? 'Enter' : keyToPress === 'Tab' ? 'Tab' : keyToPress === 'Escape' ? 'Escape' : `Key${keyToPress}`,
            bubbles: true,
            cancelable: true
          };

          focusedElement.dispatchEvent(new KeyboardEvent('keydown', keyEventInit));
          focusedElement.dispatchEvent(new KeyboardEvent('keypress', keyEventInit));
          focusedElement.dispatchEvent(new KeyboardEvent('keyup', keyEventInit));

          return { success: true, message: `Pressed ${keyToPress} key` };
        }
        return { success: false, message: 'No focused element to send key to' };

      case 'clear_input':
        // Clear the currently focused input field
        const activeEl = document.activeElement as HTMLInputElement;
        if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.getAttribute('contenteditable') === 'true')) {
          // Select all and delete
          if (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') {
            activeEl.select();
            document.execCommand('delete');
            activeEl.value = '';
            activeEl.dispatchEvent(new Event('input', { bubbles: true }));
          } else {
            activeEl.textContent = '';
            activeEl.dispatchEvent(new Event('input', { bubbles: true }));
          }
          return { success: true, message: 'Cleared input field' };
        }
        return { success: false, message: 'No input field focused to clear' };

      case 'key_combination':
        // Press a combination of keys like ["Control", "A"] or ["Enter"]
        const keysList = keys || ['Enter'];
        const targetEl = document.activeElement || document.body;

        // Hold down all keys except the last one
        for (let i = 0; i < keysList.length - 1; i++) {
          const k = keysList[i];
          targetEl.dispatchEvent(new KeyboardEvent('keydown', {
            key: k,
            code: k,
            bubbles: true,
            cancelable: true
          }));
        }

        // Press the last key
        const lastKey = keysList[keysList.length - 1];
        targetEl.dispatchEvent(new KeyboardEvent('keydown', { key: lastKey, code: lastKey, bubbles: true }));
        targetEl.dispatchEvent(new KeyboardEvent('keypress', { key: lastKey, code: lastKey, bubbles: true }));
        targetEl.dispatchEvent(new KeyboardEvent('keyup', { key: lastKey, code: lastKey, bubbles: true }));

        // Release all held keys in reverse order
        for (let i = keysList.length - 2; i >= 0; i--) {
          const k = keysList[i];
          targetEl.dispatchEvent(new KeyboardEvent('keyup', {
            key: k,
            code: k,
            bubbles: true,
            cancelable: true
          }));
        }

        return { success: true, message: `Pressed key combination: ${keysList.join('+')}` };

      case 'hover':
        // Hover at specific coordinates
        if (coordinates) {
          const hoverEl = document.elementFromPoint(coordinates.x, coordinates.y);
          if (hoverEl) {
            hoverEl.dispatchEvent(new MouseEvent('mouseover', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: coordinates.x,
              clientY: coordinates.y
            }));
            hoverEl.dispatchEvent(new MouseEvent('mouseenter', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: coordinates.x,
              clientY: coordinates.y
            }));
            return { success: true, message: `Hovered at (${coordinates.x}, ${coordinates.y})`, element: hoverEl.tagName };
          }
          return { success: false, message: `No element at (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: 'Coordinates required for hover' };

      case 'drag_drop':
        // Drag and drop from coordinates to destination
        if (coordinates && destination) {
          const dragEl = document.elementFromPoint(coordinates.x, coordinates.y);
          const dropEl = document.elementFromPoint(destination.x, destination.y);

          if (dragEl && dropEl) {
            try {
              const dataTransfer = new DataTransfer();
              dataTransfer.effectAllowed = 'all';

              // Step 1: Mouse down at source
              dragEl.dispatchEvent(new MouseEvent('mousedown', {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y,
                buttons: 1
              }));

              // Step 2: Drag start event
              dragEl.dispatchEvent(new DragEvent('dragstart', {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y,
                dataTransfer: dataTransfer
              }));

              // Step 3: Simulate drag movement with mousemove events
              // Calculate steps between source and destination
              const steps = 10;
              const stepX = (destination.x - coordinates.x) / steps;
              const stepY = (destination.y - coordinates.y) / steps;

              for (let i = 1; i <= steps; i++) {
                const currentX = coordinates.x + stepX * i;
                const currentY = coordinates.y + stepY * i;
                const currentEl = document.elementFromPoint(currentX, currentY);

                // Mouse move
                if (currentEl) {
                  currentEl.dispatchEvent(new MouseEvent('mousemove', {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: currentX,
                    clientY: currentY,
                    buttons: 1
                  }));

                  // Drag over
                  currentEl.dispatchEvent(new DragEvent('dragover', {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: currentX,
                    clientY: currentY,
                    dataTransfer: dataTransfer
                  }));

                  // Drag enter on first arrival
                  if (i === 1 && currentEl !== dragEl) {
                    currentEl.dispatchEvent(new DragEvent('dragenter', {
                      bubbles: true,
                      cancelable: true,
                      view: window,
                      clientX: currentX,
                      clientY: currentY,
                      dataTransfer: dataTransfer
                    }));
                  }
                }
              }

              // Step 4: Drop at destination
              dropEl.dispatchEvent(new DragEvent('drop', {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y,
                dataTransfer: dataTransfer
              }));

              // Step 5: Drag end on source
              dragEl.dispatchEvent(new DragEvent('dragend', {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y,
                dataTransfer: dataTransfer
              }));

              // Step 6: Mouse up at destination
              dropEl.dispatchEvent(new MouseEvent('mouseup', {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y
              }));

              return { success: true, message: `Dragged from (${coordinates.x}, ${coordinates.y}) to (${destination.x}, ${destination.y})` };
            } catch (error) {
              return { success: false, message: `Drag and drop failed: ${error}` };
            }
          }
          return { success: false, message: 'Could not find elements at drag or drop coordinates' };
        }
        return { success: false, message: 'Both coordinates and destination required for drag_drop' };

      case 'mouse_move':
        // Simulate mouse move by dispatching mouse events
        if (coordinates) {
          const element = document.elementFromPoint(coordinates.x, coordinates.y);
          if (element) {
            const moveEvent = new MouseEvent('mousemove', {
              bubbles: true,
              cancelable: true,
              clientX: coordinates.x,
              clientY: coordinates.y,
              view: window
            });
            element.dispatchEvent(moveEvent);
            return { success: true, message: `Mouse moved to (${coordinates.x}, ${coordinates.y})` };
          }
          return { success: false, message: `No element at coordinates (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: 'Coordinates required for mouse_move action' };

      case 'screenshot':
        // This would need to be handled by the background script
        return { success: true, message: 'Screenshot request sent to background' };

      default:
        return { success: false, message: `Unknown action: ${action}` };
    }
  } catch (error) {
    return { success: false, message: `Error: ${(error as Error).message}` };
  }
}

// ============================================================================
// HUMAN-IN-LOOP WATCH MODE (Phase 3 Task 13)
// ============================================================================

// Use window object to avoid redeclaration errors on script re-injection
declare global {
  interface Window {
    __atlasWatchModeActive?: boolean;
    __atlasWatchModeClickHandler?: ((event: MouseEvent) => void) | null;
  }
}

// Initialize if not already set
if (typeof window.__atlasWatchModeActive === 'undefined') {
  window.__atlasWatchModeActive = false;
}
if (typeof window.__atlasWatchModeClickHandler === 'undefined') {
  window.__atlasWatchModeClickHandler = null;
}

/**
 * Enable click watch mode - captures the next user click and reports details
 * Used when automation fails and we need human demonstration
 */
function enableClickWatchMode() {
  if (window.__atlasWatchModeActive) {
    console.log('[Atlas Watch Mode] Already active');
    return;
  }

  console.log('[Atlas Watch Mode] ENABLED - Click anywhere to demonstrate');

  // Add visual indicator that watch mode is active
  const watchIndicator = document.createElement('div');
  watchIndicator.id = 'atlas-watch-mode-indicator';
  watchIndicator.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: linear-gradient(135deg, #007AFF, #00C6FF);
    color: white;
    padding: 15px 20px;
    border-radius: 12px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 600;
    box-shadow: 0 4px 20px rgba(0, 122, 255, 0.4);
    z-index: 999999;
    cursor: pointer;
    animation: atlasWatchModePulse 2s infinite;
    pointer-events: none;
  `;
  watchIndicator.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px;">
      <div style="width: 12px; height: 12px; background: #4CAF50; border-radius: 50%; animation: atlasWatchModeBlink 1s infinite;"></div>
      <div>
        <div style="font-size: 12px; opacity: 0.9;">Atlas Browser Tools</div>
        <div style="font-size: 16px;">👆 Click to demonstrate</div>
      </div>
    </div>
  `;

  // Add animations
  if (!document.getElementById('atlas-watch-mode-animation')) {
    const style = document.createElement('style');
    style.id = 'atlas-watch-mode-animation';
    style.textContent = `
      @keyframes atlasWatchModePulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      @keyframes atlasWatchModeBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(watchIndicator);

  window.__atlasWatchModeActive = true;

  // Create click handler
  window.__atlasWatchModeClickHandler = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const clickX = event.clientX;
    const clickY = event.clientY;
    const target = event.target as HTMLElement;

    // Get element details
    const elementTag = target.tagName.toLowerCase();
    const elementId = target.id || '';
    const elementClass = target.className || '';
    const elementText = target.textContent?.trim().substring(0, 50) || '';
    const elementType = target.getAttribute('type') || '';
    const elementRole = target.getAttribute('role') || '';

    // Create detailed click info
    const clickInfo = {
      success: true,
      coordinates: { x: clickX, y: clickY },
      element: {
        tag: elementTag,
        id: elementId,
        class: elementClass,
        text: elementText,
        type: elementType,
        role: elementRole
      },
      message: `Human demonstrated click at (${clickX}, ${clickY}) on ${elementTag.toUpperCase()} element`
    };

    console.log('[Atlas Watch Mode] Click captured:', clickInfo);

    // Show visual feedback
    highlightElement(target, { x: clickX, y: clickY });

    // Clean up watch mode
    disableClickWatchMode();

    // Send click info to background script
    chrome.runtime.sendMessage({
      type: 'WATCH_MODE_CLICK_CAPTURED',
      data: clickInfo
    });

    // Remove the indicator
    watchIndicator.remove();
  };

  // Add click listener with capture phase to intercept all clicks
  document.addEventListener('click', window.__atlasWatchModeClickHandler!, true);

  return {
    success: true,
    message: 'Watch mode enabled'
  };
}

/**
 * Disable click watch mode
 */
function disableClickWatchMode() {
  if (!window.__atlasWatchModeActive) {
    return { success: true, message: 'Watch mode was not active' };
  }

  console.log('[Atlas Watch Mode] DISABLED');

  if (window.__atlasWatchModeClickHandler) {
    document.removeEventListener('click', window.__atlasWatchModeClickHandler, true);
    window.__atlasWatchModeClickHandler = null;
  }

  window.__atlasWatchModeActive = false;

  // Remove indicator if it exists
  const indicator = document.getElementById('atlas-watch-mode-indicator');
  if (indicator) {
    indicator.remove();
  }

  return { success: true, message: 'Watch mode disabled' };
}

// Listen for messages from background script or sidebar
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === 'PING') {
    // Respond to ping to confirm content script is loaded
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'GET_PAGE_CONTEXT') {
    const context = extractPageContext();
    sendResponse(context);
    return true;
  }

  // Get selected text for tab context seeding (Improvement #2)
  if (request.type === 'GET_SELECTION') {
    const selection = window.getSelection();
    const selectedText = selection ? selection.toString().trim() : '';
    sendResponse({ selection: selectedText });
    return true;
  }

  // Update cursor persistence setting
  if (request.type === 'SETTINGS_UPDATED') {
    if (request.settings && request.settings.persistAICursor !== undefined) {
      persistAICursor = request.settings.persistAICursor;
      console.log('[Atlas] Cursor persistence updated:', persistAICursor);
    }
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'EXECUTE_ACTION') {
    const result = executePageAction(
      request.action,
      request.target,
      request.value,
      request.selector,
      request.coordinates,
      request.direction,
      request.amount,
      request.key,
      request.keys,
      request.destination
    );

    // Handle both synchronous and asynchronous results
    if (result instanceof Promise) {
      result.then(sendResponse);
      return true; // Keep message channel open for async response
    } else {
      sendResponse(result);
      return true;
    }
  }

  if (request.type === 'GET_SELECTED_TEXT') {
    const selectedText = window.getSelection()?.toString() || '';
    sendResponse({ text: selectedText });
    return true;
  }

  if (request.type === 'ENABLE_WATCH_MODE') {
    const result = enableClickWatchMode();
    sendResponse(result);
    return true;
  }

  if (request.type === 'DISABLE_WATCH_MODE') {
    const result = disableClickWatchMode();
    sendResponse(result);
    return true;
  }

  if (request.type === 'SHOW_AUTOMATION_BORDER') {
    showAutomationBorder();
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'HIDE_AUTOMATION_BORDER') {
    hideAutomationBorder();
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'SHOW_AI_CURSOR') {
    showAICursor(request.x, request.y);
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'HIDE_AI_CURSOR') {
    hideAICursor();
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'HIDE_OVERLAYS_FOR_SCREENSHOT') {
    hideAutomationOverlaysForScreenshot();
    sendResponse({ success: true });
    return true;
  }

  if (request.type === 'RESTORE_OVERLAYS') {
    restoreAutomationOverlays();
    sendResponse({ success: true });
    return true;
  }
});

/**
 * Send page load event to background when DOM is fully ready
 * Waits for DOM to be interactive before sending message to ensure
 * all page data (links, forms, etc.) is available
 */
function sendPageLoadMessage() {
  chrome.runtime.sendMessage({
    type: 'PAGE_LOADED',
    url: window.location.href,
    title: document.title,
    timestamp: Date.now()
  }).catch(error => {
    // Silently fail if background script is not available
    // (might happen on restricted pages)
    console.debug('Could not send PAGE_LOADED message:', error);
  });

  console.log('Atlas content script loaded on:', window.location.href);
}

// Wait for DOM to be ready before sending page load message
// This prevents race conditions where page data isn't available yet
if (document.readyState === 'loading') {
  // DOM is still loading, wait for it
  document.addEventListener('DOMContentLoaded', sendPageLoadMessage, { once: true });
} else {
  // DOM is already interactive or complete
  sendPageLoadMessage();
}
