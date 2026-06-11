"""Genera la coppia di chiavi VAPID per le notifiche Web Push.

Uso:  python generate_vapid_keys.py
Copia i valori stampati nel file .env (VAPID_PRIVATE_KEY / VAPID_PUBLIC_KEY).
"""
import base64
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


key = ec.generate_private_key(ec.SECP256R1())
priv = key.private_numbers().private_value.to_bytes(32, "big")
pub = key.public_key().public_bytes(serialization.Encoding.X962,
                                    serialization.PublicFormat.UncompressedPoint)

print("VAPID_PRIVATE_KEY=" + b64url(priv))
print("VAPID_PUBLIC_KEY=" + b64url(pub))
