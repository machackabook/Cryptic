"""GAIA OMNIMESH reference runtime: strict contracts, no simulated providers."""
from __future__ import annotations

import hashlib
import importlib.metadata
import json
import pathlib
import ssl
import urllib.request
from dataclasses import dataclass, asdict
from typing import Any, Callable, Iterable


class ValidationError(ValueError):
    pass


def compact_to_target(nbits: int, *, pow_limit: int | None = None) -> int:
    """Decode Bitcoin nBits using Bitcoin Core's negative/zero/overflow rules."""
    if not isinstance(nbits, int) or not 0 <= nbits <= 0xFFFFFFFF:
        raise ValidationError("nBits must be an unsigned 32-bit integer")
    size = nbits >> 24
    word = nbits & 0x007FFFFF
    negative = bool(nbits & 0x00800000) and word != 0
    overflow = word != 0 and (
        size > 34 or (word > 0xFF and size > 33) or (word > 0xFFFF and size > 32)
    )
    if negative:
        raise ValidationError("negative compact target")
    if overflow:
        raise ValidationError("compact target overflow")
    target = word >> (8 * (3 - size)) if size <= 3 else word << (8 * (size - 3))
    if target == 0:
        raise ValidationError("zero compact target")
    if pow_limit is not None and target > pow_limit:
        raise ValidationError("target exceeds configured proof-of-work limit")
    return target


def target_to_compact(target: int) -> int:
    if not isinstance(target, int) or target <= 0:
        raise ValidationError("target must be a positive integer")
    size = (target.bit_length() + 7) // 8
    compact = target << (8 * (3 - size)) if size <= 3 else target >> (8 * (size - 3))
    if compact & 0x00800000:
        compact >>= 8
        size += 1
    return (size << 24) | (compact & 0x007FFFFF)


def sha256d(data: bytes) -> bytes:
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()


def verify_header_pow(header80: bytes, nbits: int, *, pow_limit: int | None = None) -> dict[str, Any]:
    if not isinstance(header80, bytes) or len(header80) != 80:
        raise ValidationError("Bitcoin block header must be exactly 80 bytes")
    target = compact_to_target(nbits, pow_limit=pow_limit)
    if target_to_compact(target) != nbits:
        raise ValidationError("non-canonical compact target encoding")
    digest = sha256d(header80)
    value = int.from_bytes(digest, "little")
    return {
        "valid": value <= target,
        "hash_display_be": digest[::-1].hex(),
        "target_hex": f"{target:064x}",
        "hash_value_le": f"{value:064x}",
        "nbits": f"{nbits:08x}",
    }


@dataclass(frozen=True)
class RuntimeReceipt:
    component: str
    event: str
    status: str
    evidence_sha256: str
    parent_sha256: str | None = None

    def canonical_bytes(self) -> bytes:
        return json.dumps(asdict(self), sort_keys=True, separators=(",", ":")).encode()


class EvolutionThread:
    """Observe → Propose → Validate → Promote; promotion requires explicit authorization."""
    STATES = ("OBSERVED", "PROPOSED", "VALIDATED", "PROMOTED", "REJECTED")

    def __init__(self) -> None:
        self.state = "OBSERVED"
        self.receipts: list[RuntimeReceipt] = []
        self._proposed_sha256: str | None = None
        self._validated_sha256: str | None = None

    def _record(self, event: str, status: str, evidence: bytes) -> RuntimeReceipt:
        parent = hashlib.sha256(self.receipts[-1].canonical_bytes()).hexdigest() if self.receipts else None
        receipt = RuntimeReceipt("EvolutionThread", event, status, hashlib.sha256(evidence).hexdigest(), parent)
        self.receipts.append(receipt)
        return receipt

    def propose(self, proposal: bytes) -> RuntimeReceipt:
        if self.state != "OBSERVED" or not isinstance(proposal, bytes) or not proposal:
            raise ValidationError("proposal requires OBSERVED state and non-empty bytes")
        self._proposed_sha256 = hashlib.sha256(proposal).hexdigest()
        self.state = "PROPOSED"
        return self._record("PROPOSE", "PENDING_VALIDATION", proposal)

    def validate(self, proposal: bytes, validators: Iterable[Callable[[bytes], bool]]) -> RuntimeReceipt:
        if self.state != "PROPOSED":
            raise ValidationError("validation requires PROPOSED state")
        digest = hashlib.sha256(proposal).hexdigest() if isinstance(proposal, bytes) else ""
        if digest != self._proposed_sha256:
            self.state = "REJECTED"
            self._record("VALIDATE", "REJECTED", proposal if isinstance(proposal, bytes) else b"")
            raise ValidationError("validation payload does not match the proposed bytes")
        checks = list(validators)
        if len({id(check) for check in checks}) < 2 or not all(check(proposal) is True for check in checks):
            self.state = "REJECTED"
            self._record("VALIDATE", "REJECTED", proposal)
            raise ValidationError("validation requires two distinct independent validators to pass")
        self._validated_sha256 = digest
        self.state = "VALIDATED"
        return self._record("VALIDATE", "PASSED", proposal)

    def promote(self, proposal: bytes, *, authorized: bool, cain_passed: bool, abel_passed: bool) -> RuntimeReceipt:
        if self.state != "VALIDATED":
            raise ValidationError("promotion requires VALIDATED state")
        digest = hashlib.sha256(proposal).hexdigest() if isinstance(proposal, bytes) else ""
        if digest != self._validated_sha256:
            self.state = "REJECTED"
            self._record("PROMOTE", "REJECTED", proposal if isinstance(proposal, bytes) else b"")
            raise ValidationError("promotion payload does not match the validated proposal")
        if not (authorized is True and cain_passed is True and abel_passed is True):
            self.state = "REJECTED"
            self._record("PROMOTE", "REJECTED", proposal)
            raise ValidationError("promotion requires explicit authorization and both independent gates")
        self.state = "PROMOTED"
        return self._record("PROMOTE", "PROMOTED", proposal)


class GPUComputeProvider:
    """Discover real installed GPU plugins; never silently substitutes simulated compute."""
    ENTRY_POINT_GROUP = "gaia.omnimesh.gpu"

    @classmethod
    def discover(cls) -> list[dict[str, str]]:
        found = []
        eps = importlib.metadata.entry_points()
        selected = eps.select(group=cls.ENTRY_POINT_GROUP) if hasattr(eps, "select") else eps.get(cls.ENTRY_POINT_GROUP, [])
        for ep in selected:
            found.append({"name": ep.name, "distribution": ep.dist.name if ep.dist else "unknown"})
        return found

    @classmethod
    def load(cls, name: str) -> Any:
        eps = importlib.metadata.entry_points()
        selected = eps.select(group=cls.ENTRY_POINT_GROUP) if hasattr(eps, "select") else eps.get(cls.ENTRY_POINT_GROUP, [])
        for ep in selected:
            if ep.name == name:
                provider = ep.load()()
                if not callable(getattr(provider, "compute_batch", None)):
                    raise ValidationError("GPU provider must implement compute_batch")
                if not callable(getattr(provider, "device_info", None)):
                    raise ValidationError("GPU provider must implement device_info")
                return provider
        raise ValidationError(f"GPU provider not installed: {name}")


class OmniMeshTransport:
    """Authenticated HTTPS mTLS transport for small, non-secret receipt envelopes."""
    def __init__(self, endpoint: str, ca_file: str, client_cert: str, client_key: str, timeout: float = 10.0):
        if not endpoint.startswith("https://"):
            raise ValidationError("OmniMesh remote endpoint must use HTTPS")
        self.endpoint = endpoint
        self.timeout = timeout
        self.context = ssl.create_default_context(cafile=ca_file)
        self.context.load_cert_chain(client_cert, client_key)

    def send_receipt(self, receipt: RuntimeReceipt) -> int:
        body = receipt.canonical_bytes()
        request = urllib.request.Request(
            self.endpoint, data=body, headers={"Content-Type": "application/json"}, method="POST"
        )
        with urllib.request.urlopen(request, context=self.context, timeout=self.timeout) as response:
            return int(response.status)


def build_quine_manifest(root: pathlib.Path) -> dict[str, Any]:
    root = root.resolve(strict=True)
    if not root.is_dir():
        raise ValidationError("release root must be a directory")
    files: dict[str, str] = {}
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise ValidationError(f"release contains symlink: {path.relative_to(root)}")
        if path.is_file() and ".git" not in path.parts and "__pycache__" not in path.parts:
            rel = path.relative_to(root).as_posix()
            files[rel] = hashlib.sha256(path.read_bytes()).hexdigest()
    payload = {"schema": "tdoc-cryptic-quine.release.v1", "files": files}
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    payload["manifest_sha256"] = hashlib.sha256(canonical).hexdigest()
    return payload


def verify_quine_manifest(root: pathlib.Path, manifest: dict[str, Any]) -> bool:
    expected = manifest.get("files")
    if manifest.get("schema") != "tdoc-cryptic-quine.release.v1" or not isinstance(expected, dict):
        raise ValidationError("unsupported or malformed release manifest")
    actual = build_quine_manifest(root)
    return actual["files"] == expected
