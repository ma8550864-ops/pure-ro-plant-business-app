
const SUPABASE_URL = "https://hzjzykhacndocnwpjzgv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_iSbO6QSwMPtu5z_0HJDfOQ_z-4yN6pZ";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
