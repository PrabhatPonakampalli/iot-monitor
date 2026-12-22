import argparse
import random
import threading
import time
import requests


def run(device_id, url, key, interval, base_temp):
    temp, hum = base_temp, 55.0
    while True:
        temp += random.uniform(-0.3, 0.3)
        hum = min(95, max(20, hum + random.uniform(-0.8, 0.8)))
        spike = random.uniform(8, 12) if random.random() < 0.02 else 0
        payload = {'device_id': device_id,
                   'temperature': round(temp + spike, 1),
                   'humidity': round(hum, 1)}
        try:
            r = requests.post(url, json=payload,
                              headers={'X-API-Key': key}, timeout=5)
            print(device_id, r.status_code, payload)
        except requests.RequestException as e:
            print(device_id, 'failed:', e)
        time.sleep(interval)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--url', default='http://localhost:8000/api/readings')
    p.add_argument('--key', default='dev-key')
    p.add_argument('--devices', type=int, default=3)
    p.add_argument('--interval', type=float, default=5)
    a = p.parse_args()
    for i in range(a.devices):
        threading.Thread(
            target=run, daemon=True,
            args=(f'sim-{i+1:02d}', a.url, a.key, a.interval, 26 + i * 2)
        ).start()
    while True:
        time.sleep(1)