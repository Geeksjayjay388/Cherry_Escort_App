import { useEffect, useState } from 'react';

function getGreetingByHour(h: number): string {
  if (h >= 4 && h < 12) return 'Good morning';
  if (h >= 12 && h < 14) return 'Good noon';
  if (h >= 14 && h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function useTimeGreeting(): string {
  const [greeting, setGreeting] = useState<string>(() =>
    getGreetingByHour(new Date().getHours())
  );

  useEffect(() => {
    let mounted = true;

    async function fetchRealTimeGreeting() {
      try {
        const res = await fetch('https://worldtimeapi.org/api/timezone/Africa/Nairobi', {
          signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) throw new Error('Time API failed');
        const data = await res.json();
        const datetimeStr = data.datetime;
        if (typeof datetimeStr === 'string' && datetimeStr.length >= 13) {
          const hourPart = Number(datetimeStr.slice(11, 13));
          if (!Number.isNaN(hourPart) && mounted) {
            setGreeting(getGreetingByHour(hourPart));
            return;
          }
        }
      } catch {
        // Fallback to local device time if network API fails
      }

      if (mounted) {
        setGreeting(getGreetingByHour(new Date().getHours()));
      }
    }

    void fetchRealTimeGreeting();
    const interval = window.setInterval(() => {
      void fetchRealTimeGreeting();
    }, 15 * 60 * 1000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  return greeting;
}
