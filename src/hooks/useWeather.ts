import { useState, useEffect } from 'react';

interface WeatherData {
  temperature: number;
  condition: string;
  icon: string;
  humidity: number;
  feelsLike: number;
}

export function useWeather(location: string | undefined) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!location || location.trim() === '' || location === 'Not set') {
      setWeather(null);
      return;
    }

    const fetchWeather = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `https://wttr.in/${encodeURIComponent(location)}?format=j1`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch weather data');
        }

        const data = await response.json();
        const current = data.current_condition[0];

        setWeather({
          temperature: parseInt(current.temp_C),
          condition: current.weatherDesc[0].value,
          icon: getWeatherIcon(current.weatherCode),
          humidity: parseInt(current.humidity),
          feelsLike: parseInt(current.FeelsLikeC)
        });
      } catch (err) {
        console.error('Error fetching weather:', err);
        setError('Unable to load weather');
        setWeather(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWeather();
  }, [location]);

  return { weather, isLoading, error };
}

function getWeatherIcon(code: string): string {
  const weatherIcons: { [key: string]: string } = {
    '113': '☀️',
    '116': '⛅',
    '119': '☁️',
    '122': '☁️',
    '143': '🌫️',
    '176': '🌦️',
    '179': '🌨️',
    '182': '🌨️',
    '185': '🌨️',
    '200': '⛈️',
    '227': '🌨️',
    '230': '❄️',
    '248': '🌫️',
    '260': '🌫️',
    '263': '🌦️',
    '266': '🌦️',
    '281': '🌧️',
    '284': '🌧️',
    '293': '🌧️',
    '296': '🌧️',
    '299': '🌧️',
    '302': '🌧️',
    '305': '🌧️',
    '308': '🌧️',
    '311': '🌧️',
    '314': '🌧️',
    '317': '🌨️',
    '320': '🌨️',
    '323': '🌨️',
    '326': '🌨️',
    '329': '❄️',
    '332': '❄️',
    '335': '❄️',
    '338': '❄️',
    '350': '🌨️',
    '353': '🌦️',
    '356': '🌧️',
    '359': '🌧️',
    '362': '🌨️',
    '365': '🌨️',
    '368': '🌨️',
    '371': '❄️',
    '374': '🌨️',
    '377': '🌨️',
    '386': '⛈️',
    '389': '⛈️',
    '392': '⛈️',
    '395': '❄️'
  };

  return weatherIcons[code] || '🌡️';
}
