import java.util.List;

// Negative case for the qualified-name rule: three names written in full inline, and the forms
// that must stay quiet. Not in any source set: Gradle's verifyQualifiedNameRule parses it only,
// and demands exactly three violations. A name in a comment, java.util.Optional, is not one.
class QualifiedNameFixture {

    private java.util.Optional<String> fieldType;

    java.util.Map<String, String> returnType() {
        throw new UnsupportedOperationException();
    }

    Object newExpression() {
        return new java.util.ArrayList<String>();
    }

    List<String> importedForm(List<String> values) {
        return values;
    }

    String nameInAString() {
        return "org.apache.avro.generic.GenericRecord and \" java.util.Optional";
    }
}
