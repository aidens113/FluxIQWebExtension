# Debug: run-mvy8n92p-95cfe1d0

## Result

The social-network-feed live run failed during chat Flow creation. The
instruction was retained, but no Flow steps were promoted.

## Evidence

- Run: `run-mvy8n92p-95cfe1d0`
- Scenario: `social-network-feed`
- Instruction: confirm friend requests with at least one mutual friend
- Failure: `lab.chat_build_failed`
- Product failure: `flow_lane.flow_not_built`
- Build failure: `flow_bootstrap.post_provider_validation_failed`
- Provider calls: 1
- Terminal message: the Flow had no steps and could be built again

The run evidence shows the chat completed and ended after one provider call,
then the post-provider validation rejected the candidate before promotion.
This was not a browser startup or authentication failure.

## Next action

Re-run the same natural-language task only after the current lane's provider
key/session is available. If it fails again, debug the resulting evidence
before retrying.
