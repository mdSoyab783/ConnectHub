import { getImageUrl } from "@/shared/lib";

const Avatar = ({
  src,
  alt,
  size = 45,
  className = "",
}) => {
  return (
    <img
      src={getImageUrl(src)}
      alt={alt}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        objectFit: "cover",
      }}
      onError={(e) => {
        e.target.src = "/default-avatar.svg";
      }}
    />
  );
};

export default Avatar;