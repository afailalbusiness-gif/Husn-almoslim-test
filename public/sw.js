/* Service Worker for Hisn al-Muslim Interactive Tasbih Notifications */

const CHANNEL_NAME = 'hisn_tasbih_channel';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function broadcastTasbihEvent(payload) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel fallback
  }

  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      client.postMessage(payload);
    }
  });
}

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  const action = event.action;

  if (action === 'tasbih') {
    const targetCount = Number(data.targetCount) || 10;
    const nextCount = Math.min(targetCount, (Number(data.currentCount) || 0) + 1);
    const isCompleted = nextCount >= targetCount;

    const updatedData = {
      ...data,
      currentCount: nextCount,
    };

    const completedMsg = data.completedMessage || 'تقبّل الله طاعتك';
    const tapLabelPrefix = data.tapLabelPrefix || 'سبّح الآن';

    const updatePromise = broadcastTasbihEvent({
      type: 'SW_TASBIH_TAP',
      alertId: data.alertId,
      nextCount,
      targetCount,
      isCompleted,
    }).then(() => {
      if (isCompleted) {
        return self.registration
          .showNotification(completedMsg, {
            body: `${data.dhikrText || ''}\n(${nextCount} / ${targetCount})`,
            tag: notification.tag || 'hisn-almuslim-tasbih',
            renotify: false,
            silent: true,
            data: updatedData,
          })
          .then(() => {
            setTimeout(() => {
              self.registration
                .getNotifications({ tag: notification.tag || 'hisn-almuslim-tasbih' })
                .then((list) => list.forEach((n) => n.close()));
            }, 2500);
          });
      }

      return self.registration.showNotification(
        `${data.categoryLabel || 'ذَكِّرني'} · ${nextCount} / ${targetCount}`,
        {
          body: data.dhikrText || '',
          tag: notification.tag || 'hisn-almuslim-tasbih',
          renotify: false,
          silent: true,
          requireInteraction: true,
          data: updatedData,
          actions: [
            {
              action: 'tasbih',
              title: `${tapLabelPrefix} (${nextCount} / ${targetCount})`,
            },
          ],
        }
      );
    });

    event.waitUntil(updatePromise);
    return;
  }

  // Clicking the notification body focuses an existing window if available
  notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});
