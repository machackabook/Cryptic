import pathlib
import tempfile
import unittest

from compute.omnimesh_runtime import (
    EvolutionThread, GPUComputeProvider, ValidationError,
    build_quine_manifest, compact_to_target, target_to_compact,
    verify_header_pow, verify_quine_manifest,
)


class RuntimeTests(unittest.TestCase):
    def test_genesis_compact_target_round_trip(self):
        bits = 0x1D00FFFF
        target = compact_to_target(bits)
        self.assertEqual(target_to_compact(target), bits)

    def test_compact_target_rejects_negative_zero_and_overflow(self):
        for bits in (0x1D80FFFF, 0x01000000, 0x23010000):
            with self.subTest(bits=hex(bits)), self.assertRaises(ValidationError):
                compact_to_target(bits)

    def test_header_requires_exactly_80_bytes(self):
        with self.assertRaises(ValidationError):
            verify_header_pow(b"short", 0x1D00FFFF)

    def test_evolution_requires_independent_gates_and_authorization(self):
        runtime = EvolutionThread()
        proposal = b"candidate"
        runtime.propose(proposal)
        runtime.validate(proposal, [lambda value: value == proposal, lambda value: len(value) > 0])
        with self.assertRaises(ValidationError):
            runtime.promote(proposal, authorized=False, cain_passed=True, abel_passed=True)
        self.assertEqual(runtime.state, "REJECTED")
        self.assertEqual(runtime.receipts[-1].status, "REJECTED")

    def test_evolution_rejects_changed_promotion_payload(self):
        runtime = EvolutionThread()
        proposal = b"candidate"
        runtime.propose(proposal)
        runtime.validate(proposal, [lambda value: True, lambda value: len(value) > 0])
        with self.assertRaises(ValidationError):
            runtime.promote(b"tampered", authorized=True, cain_passed=True, abel_passed=True)
        self.assertEqual(runtime.state, "REJECTED")

    def test_evolution_requires_two_distinct_validators(self):
        runtime = EvolutionThread()
        proposal = b"candidate"
        runtime.propose(proposal)
        with self.assertRaises(ValidationError):
            runtime.validate(proposal, [lambda value: True])
        self.assertEqual(runtime.state, "REJECTED")

    def test_evolution_promotes_only_after_all_gates(self):
        runtime = EvolutionThread()
        proposal = b"candidate"
        runtime.propose(proposal)
        runtime.validate(proposal, [lambda value: True, lambda value: True])
        receipt = runtime.promote(proposal, authorized=True, cain_passed=True, abel_passed=True)
        self.assertEqual(receipt.status, "PROMOTED")

    def test_quine_manifest_detects_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            (root / "a.txt").write_text("alpha")
            manifest = build_quine_manifest(root)
            self.assertTrue(verify_quine_manifest(root, manifest))
            (root / "a.txt").write_text("beta")
            self.assertFalse(verify_quine_manifest(root, manifest))

    def test_gpu_discovery_is_real_plugin_inventory(self):
        self.assertIsInstance(GPUComputeProvider.discover(), list)


if __name__ == "__main__":
    unittest.main()
