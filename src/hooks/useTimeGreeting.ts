import { useEffect, useState } from 'react';

function getGreetingByHour(h: number): string {
  if (h >= 4 && h < 12) return 'Good morning';
  if (h >= 12 && h < 14) return 'Good noon';
  if (h >= 14 && h < 18) return 'Good afternoon';
  return 'Good evening';
}

function getNairobiHour(): number {
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Nairobi',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date());
    const hour = Number(formatted);
    if (!Number.isNaN(hour) && hour >= 0 && hour <= 23) {
      return hour;
    }
  } catch {
    // Fallback to local device time if Intl timezone formatting fails
  }
  return new Date().getHours();
}

export function useTimeGreeting(): string {
  const [greeting, setGreeting] = useState<string>(() =>
    getGreetingByHour(getNairobiHour())
  );

  useEffect(() => {
    const updateGreeting = () => {
      setGreeting(getGreetingByHour(getNairobiHour()));
    };

    updateGreeting();
    const interval = window.setInterval(updateGreeting, 15 * 60 * 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  return greeting;
}
