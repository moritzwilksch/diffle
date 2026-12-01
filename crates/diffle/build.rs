// Generates the wire types from the JSON Schema that `scripts/protocol-schema.ts` exports from `src/shared/`.
use std::{env, fs, path::Path};

fn main() {
    // A release build embeds the client; a rebuild of it renames its hashed assets.
    println!("cargo:rerun-if-changed=client");

    let schema_path = "protocol.generated.json";
    println!("cargo:rerun-if-changed={schema_path}");
    let text = fs::read_to_string(schema_path).expect("read protocol schema");
    let schema: schemars::schema::RootSchema = serde_json::from_str(&text).expect("parse protocol schema");
    let mut settings = typify::TypeSpaceSettings::default();
    // Wire values compare directly: whether a thread moved, a review changed, a server's projects changed.
    settings.map_typespace_settings(|s| s.with_required_trait(typify::typespace::TypespaceTrait::PartialEq));
    let mut space = typify::TypeSpace::new(&settings);
    space.add_root_schema(schema).expect("convert protocol schema");
    let stream = space.to_stream().expect("render protocol types");
    let file = syn::parse2::<syn::File>(stream).expect("parse generated types");
    let out = Path::new(&env::var("OUT_DIR").unwrap()).join("protocol.rs");
    fs::write(out, prettyplease::unparse(&file)).expect("write generated types");
}
