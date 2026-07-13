import mongoose from "mongoose";

const categorySchema = mongoose.Schema(
{
    name:{
        type:String,
        required:[true, "Category name is required"],
        unique:true,
        trim:true
    },
    slug:{
        type:String,
        unique:true,
        lowercase:true
    },
    image: {
      type: String,
      default: "",
    },
},{timestamps:true}
);

// Auto-generate slug from name
categorySchema.pre("save", function () {
  if (this.isModified("name")) {
    this.slug = this.name.toLowerCase().replace(/\s+/g, "-");
  }
});
const Category = mongoose.model("Category", categorySchema);
export default Category;