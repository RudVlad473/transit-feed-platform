# X-06 tests-are-grouped-by-what-changes-together

## Choosing the grouping principle

Cases that differ only in their data become one parametrised case first. Then group only if at least two groups of two or more cases remain. Ask these in order and take the first that applies.

| # | Question | Group by | Group title says | Example |
| --- | --- | --- | --- | --- |
| 1 | Do some cases need a different setup (configuration, container, clock, seeded state)? | setup condition | the condition | "with a budget smaller than the backlog" |
| 2 | Does the unit make two or more separate promises? | behaviour | the promise, in `CONTEXT.md` terms | "eviction", "trails" |
| 3 | Does the unit have entry points whose behaviour never crosses (endpoints, message kinds)? | entry point | the entry point | "server time", "stream" |
| 4 | Is it one operation with many cases? | outcome | what the caller gets | "accepted", "rejected", "ignored" |

Checks on the result:

- A case that fits two groups means the principle is wrong: try the next question.
- Sibling groups follow one principle. Under question 1, cases on the default setup stay ungrouped.
- A group title never says `happy path`, `edge cases`, `errors`, `misc` or `other`.
- Groups that share no setup, helper or subject are two test files.
- One level only: a group holds cases, not groups.

The group title and the case name together give X-03's form, so a case name does not repeat what its group title already says.

## TypeScript: sibling `describe` blocks, by behaviour

From `vehicle-store.test.ts`, shortened.

```ts
describe("VehicleStore eviction", () => {
    it("keeps a vehicle exactly 30 s behind the newest Ingest time", () => {
        // arrange, act, assert
    });

    it("evicts a vehicle more than 30 s behind the newest Ingest time", () => {
        // arrange, act, assert
    });
});

describe("VehicleStore trails", () => {
    it("has no trail before a vehicle has two positions", () => {
        // arrange, act, assert
    });

    it("keeps a point exactly the trail window behind the newest report", () => {
        // arrange, act, assert
    });
});
```

## Java: `@Nested`, by setup condition

From `VehicleStreamBroadcasterBacklogTest.java`, shortened. Cases on the default budget stay in the outer class.

```java
class VehicleStreamBroadcasterBacklogTest {

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(properties = "platform.backlog.max-held-points=2")
    class WithABudgetSmallerThanTheBacklog {

        @Test
        void connect_backlogOfThreePoints_gets503() {
            // arrange, act, assert
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(properties = "platform.backlog.max-held-points=3")
    class WithABudgetEqualToTheBacklog {

        @Test
        void connect_backlogOfThreePoints_isAdmitted() {
            // arrange, act, assert
        }
    }
}
```

## Python: test classes, by outcome

A regrouping of `test_accept.py`, which is flat today. A class holds no `__init__` and no state shared between cases.

```python
class TestAcceptAccepts:
    def test_position_report_with_its_descriptors(self) -> None: ...  # arrange, act, assert

    def test_payload_of_exactly_the_size_limit(self) -> None: ...


class TestAcceptRejects:
    def test_payload_one_byte_over_the_size_limit(self) -> None: ...

    @pytest.mark.parametrize("payload", [b"{}", b'{"ARR":{}}'])
    def test_object_without_the_position_report_wrapper(self, payload: bytes) -> None: ...
```
