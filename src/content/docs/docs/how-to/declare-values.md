---
title: Declare a plugin's values
description: Tell Studio what a new value is, how a person edits it, and which Java call it is written as.
sidebar:
  order: 6
---

A bot holds your plugin's values as ordinary Java: `Greeting.to("world").times(3)`. Studio reads that call back into
a value, hands the value to your editor, and writes the edited one back as Java. To do that it needs three things
from you, for each type: what a new one is, how a person edits it, and which call it is written as. This guide
declares them. [Values are Java](/docs/explanation/values-are-java/) explains why it works this way.

Start from the project `botmaker plugin new` makes ([Make and publish a plugin](/docs/how-to/make-a-plugin/)); its
`DECLARE.md` walks through the same example.

## 1. A type: fresh, editor, Java

A type a bot can hold and Studio can edit is a `PluginType`, kept in a `static final` field of a class that
implements `TypeHolder`:

```java
public final class ExampleTypes implements TypeHolder {

    public static final DeclaredCallType<Greeting> GREETING = PluginType.value(Greeting.class)
            .fresh(() -> Greeting.to("world"))
            .editor(() -> GreetingEditor::of)
            .writtenAs(Greeting::to);

    @Override
    public List<PluginType<?>> types() {
        return List.of(GREETING);
    }
}
```

The steps come in a fixed order, and each offers only what may come next, so the compiler walks you through it:

1. **`fresh(…)`**: what a new one starts as, when a person adds one. An enum may use `firstConstant()`.
2. **`editor(…)`**: how a person edits one. The arrow before the method reference is required: it keeps JavaFX
   from loading in a host that never draws, such as `botmaker plugin validate`. `preview(…)` may follow, for how
   a value looks before it is clicked.
3. **`writtenAs…`**: which Java the value is written as. The rest of this guide is about this step.

The plugin class names the holder: `StudioPlugin.declare().types(ExampleTypes.class)`.

## 2. The short form: a factory, and links you never declare

Your own type needs only its factory:

```java
public record Greeting(String who, int times) {

    public static Greeting to(String who) {
        return new Greeting(who, 1);
    }

    public Greeting times(int times) {
        return new Greeting(who, times);
    }
}
```

```java
.writtenAs(Greeting::to)
```

`writtenAs` names the call that starts a value, and Studio reads each factory parameter by the accessor of the same
name: `to(String who)` is read by `who()`, a `boolean` parameter by `isX()` too. The accessor's type must fit the
parameter.

**Links are not declared.** Studio reads a bot's chain, `Greeting.to("world").times(3)`, by running your own public
methods on what it read, so any public method that answers your type is a link, whatever its name. Your editor edits
that chain as the bot wrote it, call by call ([Edit a value as the bot wrote it](/docs/how-to/edit-a-value/)): a
call it does not touch stays, comments included.

A value your code builds as an object, such as one your editor hands back with `ctx.set(greeting)`, is written by
its factory's parts alone, so a link the bot wrote is refused rather than lost. Edit the expression instead.

A parameter name is only kept when the class is compiled with `-parameters`. `botmaker-plugin-parent` does that for
you; in a build of your own, add it to `maven-compiler-plugin`.

Names are checked when the declaration is first built, which happens in your own `mvn verify`
(`PluginTests.assertDeclared`) and in `botmaker plugin validate`: never in a bot. A parameter with no reader of its
name and type is refused with a message naming it:

```text
com.example.greetings.api.Greeting.to's part who has no reader: com.example.greetings.api.Greeting needs a public who() answering a java.lang.String, or give an accessor per part
```

Rename one side, or name the reader yourself (section 4).

## 3. Parts: calls that are not types of their own

A value often holds other calls: a `Tree` holds `Node`s, each `Node.of(picture)`. A call nobody edits on its own is a
**part**, declared with `ComponentType.part` instead of `PluginType.value`. It has no fresh value and no editor,
only its Java:

```java
public static final DeclaredCall<Node> NODE_SHAPE = ComponentType.part(Node.class).writtenAs(Node::of);
```

The holder lists its parts in `components()`, beside `types()`. Studio reads and writes a part inside the value
that holds it.

## 4. When names do not pair: the explicit form

Some types have no parameter names to read: JDK classes, or a library's. Some pairs have different names on each
side. Name the readers yourself, one per factory parameter, in order:

```java
public static final PluginType<LocalDate> DATE = PluginType.value(LocalDate.class)
        .fresh(() -> LocalDate.of(2000, 1, 1))
        .editor(() -> BasicsEditors::date)
        .writtenAs(LocalDate::of, LocalDate::getYear, LocalDate::getMonthValue, LocalDate::getDayOfMonth);
```

A JDK or library value built as an object is written by its factory's parts alone, with no link.

When javac cannot tell the factory's overloads apart, give the type arguments:
`.<Key, Hotkey>writtenAs(Hotkey::of)`.

## 5. A method reference as a part: `builtBy`

A part the bot writes as a method reference (`Progress::gold`, `Bot::inBattle`) is read by a plain accessor, like any
other. Studio gives your factory a stand-in of the parameter's type: it equals another stand-in of the same text, and
Studio writes it back as the bot wrote it. Calling it throws.

When your factory calls the reference while it builds the value, give Studio your own method that does not. It takes
the factory's parts, may be private, and is called instead of the factory:

```java
public static final DeclaredCall<Check> AT_LEAST_SHAPE = ComponentType.part(Check.class)
        .<Fact, Integer, Check>writtenAs(Checks::atLeast, Check::fact, Check::limit)
        .builtBy((Ref.Of2<Fact, Integer, Check>) MyTypes::atLeast);
```

`builtBy` takes only a static method or a constructor with the same parts. A method that answers null or throws means
"not this call".

## 6. Several factories for one class

A class built in several ways is declared once per factory. Studio reads a call of any of them. It writes a value
with the first declaration that builds it back equal (`ComponentType.writer`). When none does, it uses the first
declaration that writes it.

```java
public static final DeclaredCall<Hotkey> HOTKEY_KEY_SHAPE = ComponentType.part(Hotkey.class)
        .<Key, Hotkey>writtenAs(Hotkey::of);

public static final DeclaredCall<Hotkey> HOTKEY_COMBO_SHAPE = ComponentType.part(Hotkey.class)
        .<Combo, Hotkey>writtenAs(Hotkey::of);
```

This needs your type's `equals` (a record has one): without it no value builds back equal, so the first
declaration writes them all. Add `.when(predicate)` only for a choice equality cannot make:
a value written as a constant when one holds it, or a value holding a lambda, which nothing builds back equal.

```java
public static final DeclaredCall<PictureTag> PICTURE_TAG = ComponentType.part(PictureTag.class)
        .<String, PictureTag>writtenAs(PictureTag::named, PictureTag::name)
        .when(tag -> BotConstants.tagName(tag) == null);
```

## 7. Other shapes

A call, on `PluginType.value(…)` after `editor` or on `ComponentType.part(…)`:

| Step | Writes | For |
|---|---|---|
| `writtenAsRecord()` | `new Point(3, 4)`, the canonical constructor, each part by its accessor | a public record with no factory |
| `writtenAsEach(Combo::of, Combo::keys)` | `Combo.of(a, b, c)` | a varargs factory |
| `.constants(Plan.NONE)` | the constant, for a value equal to it | after any of the call steps above |

A type that is no call, on `PluginType.value(…)` only:

| Step | Writes | For |
|---|---|---|
| `writtenAsConstant()` | `Mode.FAST` | an enum |
| `writtenAsLiteral()` | `"text"`, `42`, `true` | `String`, `Character`, `Boolean`, a JDK number, or a primitive |
| `writtenAsParts()` | whichever part's call built it | an interface or abstract class, each implementation declared as a part |

## 8. Check it

```bash
mvn verify                  # PluginTests.assertDeclared builds every declaration
botmaker plugin validate    # what Studio and the catalog check, headless
```

`plugin validate` also takes each type's fresh value apart, builds it back, and takes it apart again. It refuses a
declaration whose parts change on the way. It compares parts, not values, so a type needs no `equals` for this:

```text
<plugin>: <type> does not survive build(components(…)): <parts> came back as <other parts>. The host writes the parts and reads them back through build(), so a value that changes on the way is rewritten on every save
```

It refuses, too, a fresh value no declaration writes, and a part of a type no declaration writes.

Then try it in Studio with **Dev mode** on ([Make and publish a plugin](/docs/how-to/make-a-plugin/#3-try-it-in-studio)):
edit a value and read the Java Studio wrote back.
