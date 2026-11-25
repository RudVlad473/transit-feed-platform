// Negative case for the closed-set rule (VER-01): each method holds a switch with a default label
// in one of its three forms. Not in any source set: Gradle's verifyClosedSetRule parses it only,
// and demands exactly three violations of the rule.
class SwitchDefaultFixture {

    int colonForm(int value) {
        switch (value) {
            case 1:
                return 1;
            default:
                return 0;
        }
    }

    int arrowForm(int value) {
        return switch (value) {
            case 1 -> 1;
            default -> 0;
        };
    }

    int nullDefaultForm(Object value) {
        return switch (value) {
            case String text -> text.length();
            case null, default -> 0;
        };
    }
}
