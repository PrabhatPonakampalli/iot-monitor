import os
from datetime import datetime, timedelta
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, Float, String, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.environ.get('DATABASE_URL', 'sqlite:///./data.db')
if DATABASE_URL.startswith('postgres://'):
    DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql://', 1)
API_KEY = os.environ.get('API_KEY', 'dev-key')

args = {'check_same_thread': False} if DATABASE_URL.startswith('sqlite') else {}
engine = create_engine(DATABASE_URL, connect_args=args)
Session = sessionmaker(bind=engine)
Base = declarative_base()


class Reading(Base):
    __tablename__ = 'readings'
    id = Column(Integer, primary_key=True)
    device_id = Column(String, index=True)
    temperature = Column(Float)
    humidity = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


Base.metadata.create_all(engine)


class ReadingIn(BaseModel):
    device_id: str
    temperature: float
    humidity: float


app = FastAPI(title='IoT Monitor API')
origins = os.environ.get('ALLOWED_ORIGINS', '*').split(',')
app.add_middleware(CORSMiddleware, allow_origins=origins,
                   allow_methods=['*'], allow_headers=['*'])


@app.post('/api/readings', status_code=201)
def add_reading(r: ReadingIn, x_api_key: str = Header(None)):
    if x_api_key != API_KEY:
        raise HTTPException(401, 'Invalid API key')
    with Session() as s:
        s.add(Reading(**r.model_dump()))
        s.commit()
    return {'ok': True}


@app.get('/api/devices')
def list_devices():
    with Session() as s:
        return [d[0] for d in s.query(Reading.device_id).distinct().all()]


@app.get('/api/readings')
def get_readings(device_id: str, hours: int = 1, limit: int = 500):
    since = datetime.utcnow() - timedelta(hours=hours)
    with Session() as s:
        rows = (s.query(Reading)
                .filter(Reading.device_id == device_id, Reading.created_at >= since)
                .order_by(Reading.created_at.desc()).limit(limit).all())
    return [{'temperature': r.temperature, 'humidity': r.humidity,
             'time': r.created_at.isoformat() + 'Z'} for r in reversed(rows)]