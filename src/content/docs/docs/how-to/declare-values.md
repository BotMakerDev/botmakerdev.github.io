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

**Links are not declared.** `botmaker-plugin-parent` weaves your classes when it builds them, so each value records
the calls that made it: `Greeting.to("world").times(3)` remembers `to("world")`, then `times(3)`. A public
constructor called from outside its class starts a chain too (`new Shot("a.png").frames(3)`), but a record's
canonical constructor never does, since your own code calls it to copy a value. Studio writes a value by the calls it
recorded, and reads a bot's chain by running your own public methods on what it read. Nothing pairs a link with a
reader, so any public method that answers your type is a link, whatever its name.

A value with no recorded calls, such as one your code copies by its canonical constructor, is written by its
factory's parts alone, and its links are lost. A plugin that edits a value its bot wrote should edit the recorded
calls (`Chains.withArgs`, `Chains.without` in bot-api) instead of copying the record.

A parameter name is only kept when the class is compiled with `-parameters`. `botmaker-plugin-parent` does that for
you; in a build of your own, add it to `maven-compiler-plugin`, and run the weaver at `process-classes` as
plugin-parent does.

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

A class the weaver does not reach, such as a JDK or library class, records no calls, so it is written by its
factory's parts alone, with no link.

When javac cannot tell the factory's overloads apart, give the type arguments:
`.<Key, Hotkey>writtenAs(Hotkey::of)`.

## 5. Parts Studio holds as something else: `Held`

Some factory parts are not values Studio can write as they are, such as a class literal. Declare such a part once, as
a `Held` constant, and say how what Studio holds turns back into the part:

```java
static final Held<Input, String> INPUT_WHEN = Held.as(String.class, input -> sourceOf(input.when()));
```

`Held.as(kind, take)` reads the part off a value; `.part(give)` turns what Studio holds back into what the factory
takes. A factory that takes nothing Studio can hold uses `Held` parts in every place and `.builtFrom(parts -> …)` to
build the value from them. A link's argument needs none of this: a method reference or a lambda a bot wrote in a
chain (`.when(Bot::inBattle)`) is kept as the bot wrote it.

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
