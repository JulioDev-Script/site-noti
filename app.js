// PWA + Notifications
let deferredPrompt;
const $perm = document.getElementById('btn-permission');
const $install = document.getElementById('btn-install');
const $form = document.getElementById('sale-form');
const $hist = document.getElementById('history');

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      console.log('SW ok', reg.scope);
    } catch (e) {
      console.warn('SW fail', e);
    }
  });
}

// Handle install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $install.hidden = false;
});

$install?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $install.hidden = true;
});

// Ask permission
$perm.addEventListener('click', async () => {
  try {
    const result = await Notification.requestPermission();
    showToast('Permissão: ' + result);
  } catch (e) {
    showToast('Falha ao pedir permissão');
  }
});

// Submit sale
$form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const product = document.getElementById('product').value.trim();
  const price = Number(document.getElementById('price').value);
  const customer = document.getElementById('customer').value.trim();
  if (!product || !price || !customer) return;

  const sale = {
    product, price: price.toFixed(2), customer,
    at: new Date().toISOString()
  };

  // Save to local history
  const history = JSON.parse(localStorage.getItem('sales') || '[]');
  history.unshift(sale);
  localStorage.setItem('sales', JSON.stringify(history));
  renderHistory();

  // Try service worker notification first (more reliable)
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && 'showNotification' in reg) {
      try {
        await reg.showNotification('Nova venda 💸', {
          body: `${sale.customer} comprou ${sale.product} por R$ ${sale.price}`,
          icon: './icons/icon-192.png',
          badge: './icons/badge.png',
          timestamp: Date.now(),
          data: sale,
          tag: 'sale-' + sale.at,
          actions: [{action: 'ver', title: 'Abrir histórico'}]
        });
        showToast('Notificação enviada (SW).');
        return;
      } catch (err) {
        console.warn('SW notification error', err);
      }
    }
  }

  // Fallback: foreground Notification API
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('Nova venda 💸', {
        body: `${sale.customer} comprou ${sale.product} por R$ ${sale.price}`,
        icon: './icons/icon-192.png',
        badge: './icons/badge.png'
      });
      showToast('Notificação enviada (foreground).');
      return;
    } catch {}
  }

  // Ultimate fallback: in-page toast
  showToast(`Nova venda: ${sale.customer} → ${sale.product} (R$ ${sale.price})`);
});

function renderHistory() {
  const history = JSON.parse(localStorage.getItem('sales') || '[]');
  $hist.innerHTML = '';
  history.forEach(s => {
    const li = document.createElement('li');
    const when = new Date(s.at).toLocaleString();
    li.textContent = `${when} — ${s.customer} comprou ${s.product} por R$ ${s.price}`;
    $hist.appendChild(li);
  });
}
renderHistory();

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}
