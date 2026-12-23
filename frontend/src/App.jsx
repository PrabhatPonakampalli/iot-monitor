import { useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts';
import './App.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const TEMP_LIMIT = 35;

function Card({ label, value }) {
  return (
    <div className='card'>
      <div className='label'>{label}</div>
      <div className='value'>{value}</div>
    </div>
  );
}

export default function App() {
  const [devices, setDevices] = useState([]);
  const [device, setDevice] = useState('');
  const [hours, setHours] = useState(1);
  const [data, setData] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Runs once when the page loads: get the list of devices
  useEffect(() => {
    fetch(`${API}/api/devices`)
      .then((r) => {
        if (!r.ok) throw new Error('bad response');
        return r.json();
      })
      .then((list) => {
        setDevices(list);
        if (list.length) setDevice(list[0]);
        else setLoading(false);
      })
      .catch(() => {
        setError('Cannot reach the backend. Is it running?');
        setLoading(false);
      });
  }, []);

  // Runs when the device or time range changes, then every 5 seconds
  useEffect(() => {
    if (!device) return;
    const load = () =>
      fetch(`${API}/api/readings?device_id=${device}&hours=${hours}`)
        .then((r) => {
          if (!r.ok) throw new Error('bad response');
          return r.json();
        })
        .then((rows) => {
          setData(rows);
          setError('');
          setLoading(false);
        })
        .catch(() => {
          setError('Cannot reach the backend. Is it running?');
          setLoading(false);
        });
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id); // stop the timer when leaving
  }, [device, hours]);

  const temps = data.map((d) => d.temperature);
  const hums = data.map((d) => d.humidity);
  const latest = data[data.length - 1];
  const min = temps.length ? Math.min(...temps).toFixed(1) : '-';
  const max = temps.length ? Math.max(...temps).toFixed(1) : '-';
  const avg = temps.length
    ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)
    : '-';
  const avgHum = hums.length
    ? (hums.reduce((a, b) => a + b, 0) / hums.length).toFixed(1)
    : '-';
  const online =
    latest && Date.now() - new Date(latest.time).getTime() < 30000;

  return (
    <div className='app'>
      <div className='header'>
        <h1>Environment Monitor</h1>
        {latest && (
          <span className={`badge ${online ? 'online' : 'offline'}`}>
            {online ? 'Online' : 'Offline'}
          </span>
        )}
      </div>

      {error && <div className='error'>{error}</div>}

      <div className='controls'>
        <select value={device} onChange={(e) => setDevice(e.target.value)}>
          {devices.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
        >
          <option value={1}>Last hour</option>
          <option value={24}>Last 24 hours</option>
          <option value={168}>Last 7 days</option>
        </select>
      </div>

      {loading && <p>Loading...</p>}
      {!loading && !error && data.length === 0 && (
        <p>No readings yet. Is the simulator running?</p>
      )}

      {latest && (
        <div className='cards'>
          <Card label='Current temp' value={`${latest.temperature} °C`} />
          <Card label='Current humidity' value={`${latest.humidity} %`} />
          <Card label='Min temp' value={`${min} °C`} />
          <Card label='Avg temp' value={`${avg} °C`} />
          <Card label='Max temp' value={`${max} °C`} />
          <Card label='Avg humidity' value={`${avgHum} %`} />
        </div>
      )}

      {data.length > 0 && (
        <div className='chart'>
          <ResponsiveContainer width='100%' height={340}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray='3 3' />
              <XAxis
                dataKey='time'
                tickFormatter={(t) => new Date(t).toLocaleTimeString()}
                minTickGap={40}
              />
              <YAxis />
              <Tooltip
                labelFormatter={(t) => new Date(t).toLocaleString()}
              />
              <Legend />
              <ReferenceLine
                y={TEMP_LIMIT}
                stroke='red'
                strokeDasharray='6 4'
                label='Alert limit'
              />
              <Line
                type='monotone'
                dataKey='temperature'
                name='Temperature (°C)'
                stroke='#e8590c'
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type='monotone'
                dataKey='humidity'
                name='Humidity (%)'
                stroke='#1971c2'
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}