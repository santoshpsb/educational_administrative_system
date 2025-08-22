// src/controllers/studentController.js
const Student = require("../models/StudentProfileModel");
const Class = require("../models/SchoolClassModel");
const Teacher = require("../models//TeacherProfileModel");
const getNextId = require("../utils/idGeneratorUtilities");

// Helper function to determine the best contact person
const getContactPerson = (student) => {
  if (student.father?.fullName && student.father?.phone) {
    return student.father;
  }
  if (student.mother?.fullName && student.mother?.phone) {
    return student.mother;
  }
  return student.guardian; // Guardian might not have full name/phone, but it's the last fallback
};

// Helper function to fetch teachers and map them to classes
const getTeachersForClasses = async (classIds) => {
  if (!classIds || classIds.length === 0) {
    return {};
  }
  const uniqueClassIds = [...new Set(classIds)];

  const teachers = await Teacher.find({ classes: { $in: uniqueClassIds } })
    .select("teacherId teacherName classes")
    .lean();

  const teacherMap = {};
  teachers.forEach((t) => {
    t.classes.forEach((classId) => {
      const classIdStr = classId.toString();
      if (!teacherMap[classIdStr]) teacherMap[classIdStr] = [];
      teacherMap[classIdStr].push({
        teacherId: t.teacherId,
        teacherName: t.teacherName,
      });
    });
  });
  return teacherMap;
};

// Helper function to enrich student data with class details, contact info, and teachers
const enrichStudentsData = async (students) => {
  const classIds = students
    .filter((s) => s.classRef?._id)
    .map((s) => s.classRef._id.toString());

  const teacherMap = await getTeachersForClasses(classIds);

  return students.map((student) => {
    const classDoc = student.classRef || {};
    const classId = classDoc._id?.toString();
    const contactPerson = getContactPerson(student);

    return {
      ...student,
      className: classDoc.class_name,
      section: classDoc.section,
      contactName: contactPerson?.fullName || "-",
      contactPhone: contactPerson?.phone || "-",
      teachers: teacherMap[classId] || [],
    };
  });
};



// Controller function for checking class availability
exports.checkAdmissionClassAvailability = async (req, res) => {
    const { className, section } = req.query; 
    try {
        const classDoc = await Class.findOne({ class_name: className, section });

        if (!classDoc) {
            return res.status(404).json({ available: false, message: "Class not found for the specified class name and section." });
        }

        const hasSpace = classDoc.no_of_students < classDoc.threshold;

        res.json({
            available: hasSpace,
            classId: classDoc.class_id, // Return the class_id
            message: hasSpace ? "Space available" : "Class is full",
        });
    } catch (err) {
        console.error("Error checking class availability (backend):", err);
        res.status(500).json({ available: false, error: "Failed to check class availability due to a server error.", details: err.message });
    }
};

// @desc    Add a new student
// @route   POST /api/students
// @access  Private
exports.addStudent = async (req, res) => {
  try {
    const { class_id, studentId, ...studentData } = req.body; // studentId from body is intentionally ignored here as it's generated

    const classDoc = await Class.findOne({ class_id });

    if (!classDoc) {
      return res.status(404).json({ message: "Class not found" });
    }

    if (classDoc.no_of_students >= classDoc.threshold) {
      return res.status(400).json({ message: "Class is full" });
    }

    // Generate studentId based on current academic year
    const now = new Date();
    const currentYear = now.getFullYear();
    // Academic year typically starts in June (month 5 is June, 0-indexed)
    const fullAcademicYear = (now.getMonth() >= 5) ? currentYear : currentYear - 1;
    const academicYearShort = String(fullAcademicYear).slice(-2);
    const studentPrefix = `${academicYearShort}W`; // e.g., "24W" for academic year 2024-2025

    const generatedStudentId = await getNextId(studentPrefix);

    const newStudent = new Student({
      ...studentData,
      studentId: generatedStudentId, // Use the generated ID
      classRef: classDoc._id,
      active: true,
    });

    await newStudent.save();

    // Update student count in Class document
    classDoc.no_of_students += 1;
    await classDoc.save();

    res.status(201).json({ message: "Student added", student: newStudent });
  } catch (error) {
    console.error("Error adding student:", error);
    // Basic error handling for common Mongoose errors
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    if (error.code === 11000) { // Duplicate key error
      return res.status(400).json({ message: "Duplicate student ID or other unique field." });
    }
    res.status(500).json({ error: "Failed to add student", details: error.message });
  }
};

// @desc    Get all active students with pagination, sorting, and enriched data
// @route   GET /api/students/all
// @access  Private
exports.getAllStudents = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 15;
  const skip = (page - 1) * limit;

  try {
    const totalCount = await Student.countDocuments({ active: true });

    const students = await Student.find({ active: true })
      .sort({ studentId: 1 })
      .skip(skip)
      .limit(limit)
      .populate("classRef")
      .lean();

    const enrichedStudents = await enrichStudentsData(students);

    res.status(200).json({
      students: enrichedStudents,
      totalCount,
      currentPage: page,
      hasMore: skip + enrichedStudents.length < totalCount,
    });
  } catch (err) {
    console.error("Error fetching students:", err);
    res.status(500).json({ error: "Failed to fetch students", details: err.message });
  }
};

// @desc    Deactivate a student (set active = false) and decrement class student count
// @route   PUT /api/students/deactivate/:id
// @access  Private
exports.deactivateStudent = async (req, res) => {
  try {
    const studentMongoId = req.params.id;

    const student = await Student.findById(studentMongoId);
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    if (!student.active) {
      return res.status(400).json({ message: "Student is already inactive" });
    }

    // Set student as inactive
    student.active = false;
    await student.save();

    // Decrement student count in the associated Class document
    if (student.classRef) { // Ensure classRef exists before updating
      await Class.findByIdAndUpdate(student.classRef, {
        $inc: { no_of_students: -1 },
      });
    }

    res.status(200).json({ message: "Student deactivated and class count updated" });
  } catch (error) {
    console.error("Error deactivating student:", error);
    // Handle CastError for invalid IDs
    if (error.name === 'CastError') {
      return res.status(400).json({ message: "Invalid student ID format." });
    }
    res.status(500).json({ message: "Internal server error", details: error.message });
  }
};

// @desc    Update a student's data
// @route   PUT /api/students/:id
// @access  Private
exports.updateStudent = async (req, res) => {
  try {
    const studentMongoId = req.params.id;
    const { class_id, ...updatedData } = req.body;

    // Fetch existing student
    const student = await Student.findById(studentMongoId);
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const oldClassRefId = student.classRef?.toString(); // Get the old class ObjectId as string

    let newClassDoc = null;
    // If class_id is provided in the request body, attempt to find the new class
    if (class_id) {
      newClassDoc = await Class.findOne({ class_id });
      if (!newClassDoc) {
        return res.status(404).json({ message: "New class not found" });
      }
    }
    console.log(studentMongoId);
    console.log(oldClassRefId);
    console.log(class_id);
    console.log(newClassDoc);

    // Remove frontend-only fields or fields not meant for direct update
    const fieldsToRemove = [
      "_id",
      "__v",
      "teachers",
      "className",
      "section",
      "contactName",
      "contactPhone",
      "admissionSeeking",
      "class_id",
      "studentId", // Student ID should generally not be updated after creation
      "createdAt",
      "updatedAt",
    ];
    fieldsToRemove.forEach((field) => delete updatedData[field]);
  
    Object.assign(student, updatedData);
console.log(student);

    // Check if class has changed and update counts if necessary
    if (newClassDoc && oldClassRefId !== newClassDoc._id.toString()) {
      if (newClassDoc.no_of_students >= newClassDoc.threshold) {
        return res.status(400).json({ message: "The new class is full" });
      }

      // Decrement student count in the old class (if old classRef exists)
      if (oldClassRefId) {
        await Class.findByIdAndUpdate(oldClassRefId, { $inc: { no_of_students: -1 } });
      }

      // Increment student count in the new class
      await Class.findByIdAndUpdate(newClassDoc._id, { $inc: { no_of_students: 1 } });

      // Update the student's class reference
      student.classRef = newClassDoc._id;
      console.log(student.classRef,newClassDoc._id);
    }

    

    // Merge remaining updated data into the student document
  
    // Save the updated student document
    await student.save();

    // Fetch the updated student with populated classRef for the response
    const updatedStudentDoc = await Student.findById(student._id)
      .populate("classRef")
      .lean();

    // Enrich the data for the response
    const enrichedStudent = (await enrichStudentsData([updatedStudentDoc]))[0];

    res.status(200).json({
      message: "Student updated successfully",
      student: enrichedStudent,
    });
  } catch (err) {
    console.error("Error updating student:", err);
    // Basic error handling for common Mongoose errors
    if (err.name === 'CastError') {
      return res.status(400).json({ message: "Invalid student ID format." });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err.code === 11000) {
      return res.status(400).json({ message: "Duplicate field value." });
    }
    res.status(500).json({ message: "Internal Server Error", details: err.message });
  }
};

// @desc    Search students by ID or Name
// @route   GET /api/students/search?type=id&query=...
// @access  Private
exports.searchStudents = async (req, res) => {
  const { type, query, page = 1, limit = 15 } = req.query;

  if (!type || !query) {
    return res.status(400).json({ error: "Type and query parameters are required" });
  }

  try {
    const filter = { active: true };

    if (type === "id") {
      filter.studentId = { $regex: query, $options: "i" };
    } else if (type === "name") {
      filter.studentName = { $regex: query, $options: "i" };
    } else {
      return res.status(400).json({ error: "Invalid type. Must be 'id' or 'name'" });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const students = await Student.find(filter)
      .skip(skip)
      .limit(parseInt(limit))
      .populate("classRef")
      .lean();

    const totalCount = await Student.countDocuments(filter);

    const enrichedStudents = await enrichStudentsData(students);

    res.status(200).json({
      students: enrichedStudents,
      totalCount,
      hasMore: skip + enrichedStudents.length < totalCount,
    });
  } catch (err) {
    console.error("Search error:", err);
    res.status(500).json({ error: "Server error", details: err.message });
  }
};